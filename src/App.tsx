import React, { useState, useEffect, useRef } from 'react';
import { Book, ChapterTask } from './types';
import BookUpload from './components/BookUpload';
import BookDetail from './components/BookDetail';
import { BookOpen, Library, PlusCircle, Trash2, ArrowRight, ShieldCheck, RefreshCw, Layers, Compass, HelpCircle } from 'lucide-react';

export default function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch all books
  const fetchBooks = async () => {
    try {
      const res = await fetch('/api/books');
      const data = await res.json();
      setBooks(data);
    } catch (err) {
      console.error('Error fetching books:', err);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  // Poll status of currently processing book
  useEffect(() => {
    if (selectedBookId) {
      const selectedBook = books.find(b => b.id === selectedBookId);
      
      // Stop previous poll if active
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }

      // Check if selected book needs polling
      const checkProcessing = async () => {
        try {
          const res = await fetch(`/api/books/${selectedBookId}/status`);
          const statusData = await res.json();
          
          setIsProcessing(statusData.isProcessing);

          if (statusData.isProcessing || statusData.status === 'processing') {
            // Update selected book dynamically in the list
            setBooks(prev => prev.map(b => {
              if (b.id === selectedBookId) {
                return {
                  ...b,
                  status: statusData.status,
                  chapters: b.chapters.map(ch => {
                    const matched = statusData.chapters.find((c: any) => c.chapterIndex === ch.chapterIndex);
                    return matched ? { ...ch, status: matched.status, nodeCount: matched.nodeCount, retryCount: matched.retryCount, logs: matched.logs } : ch;
                  }),
                  dodReport: statusData.dodReport
                };
              }
              return b;
            }));

            // If completed now, fetch full details once
            if (statusData.status === 'completed' || statusData.status === 'failed') {
              const fullRes = await fetch(`/api/books/${selectedBookId}`);
              const fullBook = await fullRes.json();
              setBooks(prev => prev.map(b => b.id === selectedBookId ? fullBook : b));
              setIsProcessing(false);
            }
          }
        } catch (err) {
          console.error('Error polling status:', err);
        }
      };

      // Poll every 1.5 seconds if processing
      if (selectedBook && (selectedBook.status === 'processing' || isProcessing)) {
        checkProcessing(); // run immediately
        pollingRef.current = setInterval(checkProcessing, 1500);
      }
    }

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, [selectedBookId, books, isProcessing]);

  // Handle Book Creation
  const handleBookCreated = async (bookData: any) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookData)
      });
      const newBook = await res.json();
      setBooks(prev => [newBook, ...prev]);
      setSelectedBookId(newBook.id);
      setIsCreating(false);
    } catch (err) {
      console.error('Error creating book:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Start double-loop processing
  const handleStartProcessing = async () => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/start`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setIsProcessing(true);
        // Optimistically update status in frontend
        setBooks(prev => prev.map(b => b.id === selectedBookId ? { ...b, status: 'processing' } : b));
      }
    } catch (err) {
      console.error('Error starting processing:', err);
    }
  };

  // Resume double-loop processing
  const handleResumeProcessing = async () => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/start?resume=true`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setIsProcessing(true);
        setBooks(prev => prev.map(b => b.id === selectedBookId ? { ...b, status: 'processing' } : b));
      }
    } catch (err) {
      console.error('Error resuming processing:', err);
    }
  };

  // Pause double-loop processing
  const handlePauseProcessing = async () => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/pause`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setIsProcessing(false);
        setBooks(prev => prev.map(b => b.id === selectedBookId ? { ...b, status: 'failed' } : b));
      }
    } catch (err) {
      console.error('Error pausing processing:', err);
    }
  };

  // Trigger individual chapter retry
  const handleRetryChapter = async (chapterIndex: number) => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/retry/${chapterIndex}`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setIsProcessing(true);
      }
    } catch (err) {
      console.error('Error retrying chapter:', err);
    }
  };

  // Force complete chapter (manual confirm pass)
  const handleForceCompleteChapter = async (chapterIndex: number) => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/chapters/${chapterIndex}/force-complete`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setBooks(prev => prev.map(b => {
          if (b.id === selectedBookId) {
            return {
              ...b,
              chapters: b.chapters.map(ch => {
                if (ch.chapterIndex === chapterIndex) {
                  return { ...ch, status: 'completed' as const, logs: [...ch.logs, '[系统] 用户人工介入，强制确认章节完成。'] };
                }
                return ch;
              })
            };
          }
          return b;
        }));
      }
    } catch (err) {
      console.error('Error force completing chapter:', err);
    }
  };

  // Skip chapter (decision to discard)
  const handleSkipChapter = async (chapterIndex: number) => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/chapters/${chapterIndex}/skip`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setBooks(prev => prev.map(b => {
          if (b.id === selectedBookId) {
            return {
              ...b,
              chapters: b.chapters.map(ch => {
                if (ch.chapterIndex === chapterIndex) {
                  return {
                    ...ch,
                    status: 'completed' as const,
                    nodes: [],
                    relations: [],
                    nodeCount: 0,
                    logs: [...ch.logs, '[系统] 用户人工介入，舍弃并跳过了此章节。']
                  };
                }
                return ch;
              })
            };
          }
          return b;
        }));
      }
    } catch (err) {
      console.error('Error skipping chapter:', err);
    }
  };

  // Confirm chapter knowledge (manual curation save & proceed)
  const handleConfirmChapterKnowledge = async (chapterIndex: number, nodes: any[], relations: any[]) => {
    if (!selectedBookId) return;
    try {
      const res = await fetch(`/api/books/${selectedBookId}/chapters/${chapterIndex}/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ nodes, relations })
      });
      const data = await res.json();
      if (data.success) {
        setIsProcessing(true); // Since backend resumes processing remaining chapters
        setBooks(prev => prev.map(b => {
          if (b.id === selectedBookId) {
            return {
              ...b,
              status: 'processing' as const,
              chapters: b.chapters.map(ch => {
                if (ch.chapterIndex === chapterIndex) {
                  return {
                    ...ch,
                    status: 'completed' as const,
                    nodes,
                    relations,
                    nodeCount: nodes.length,
                    logs: [...ch.logs, `[人工清洗与确认] 确认并保存了该章知识点（保留 ${nodes.length} 个实体，${relations.length} 条关系）。`]
                  };
                }
                return ch;
              })
            };
          }
          return b;
        }));
      }
    } catch (err) {
      console.error('Error confirming chapter knowledge:', err);
    }
  };

  // Delete book run
  const handleDeleteBook = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deleteConfirmId !== id) {
      setDeleteConfirmId(id);
      // Automatically reset confirmation after 3 seconds
      setTimeout(() => {
        setDeleteConfirmId(prev => prev === id ? null : prev);
      }, 3000);
      return;
    }
    setDeleteConfirmId(null);
    try {
      await fetch(`/api/books/${id}`, { method: 'DELETE' });
      setBooks(prev => prev.filter(b => b.id !== id));
      if (selectedBookId === id) {
        setSelectedBookId(null);
      }
    } catch (err) {
      console.error('Error deleting book:', err);
    }
  };

  const selectedBook = books.find(b => b.id === selectedBookId);

  const getBookTypeBadge = (type: string) => {
    switch (type) {
      case 'novel': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
      case 'technical': return 'bg-indigo-50 text-indigo-700 border-indigo-100';
      case 'legal': return 'bg-rose-50 text-rose-700 border-rose-100';
      case 'poetry': return 'bg-amber-50 text-amber-700 border-amber-100';
      case 'philosophy': return 'bg-violet-50 text-violet-700 border-violet-100';
      default: return 'bg-slate-50 text-slate-700 border-slate-100';
    }
  };

  const getBookTypeName = (type: string) => {
    switch (type) {
      case 'novel': return '文学叙事';
      case 'technical': return '理工学术';
      case 'legal': return '法务条例';
      case 'poetry': return '艺术修辞';
      case 'philosophy': return '哲学体系';
      default: return '通用文档';
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans p-6 overflow-hidden h-screen w-screen">
      
      {/* Top Navigation */}
      <header className="bg-white border border-slate-200 text-slate-800 px-6 py-4 rounded-2xl shadow-sm flex items-center justify-between mb-6 shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/20">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-slate-800 tracking-tight sm:text-base">双循环迭代式书籍知识图谱生成系统</h1>
            <p className="text-[10px] text-slate-500">基于双重循环 + DoD 完成定义校验的科研级高密度知识结构提炼器</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200 font-mono font-bold flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Cloud Run Engine Live
          </span>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-grow flex flex-col lg:flex-row gap-6 overflow-hidden">
        
        {/* Left Library Sidebar */}
        <aside className="w-full lg:w-[360px] bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col h-full shrink-0 overflow-hidden">
          
          <div className="p-4.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h2 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Library className="h-4 w-4 text-indigo-600" />
              我的书籍图谱库 ({books.length})
            </h2>
            <button
              onClick={() => {
                setIsCreating(true);
                setSelectedBookId(null);
              }}
              className="text-xs bg-indigo-600 text-white hover:bg-indigo-500 font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-sm transition-all"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              添加新书
            </button>
          </div>

          {/* Book List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {books.map((b) => {
              const isSelected = selectedBookId === b.id;
              return (
                <div
                  key={b.id}
                  onClick={() => {
                    setSelectedBookId(b.id);
                    setIsCreating(false);
                  }}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all border flex items-start gap-3.5 relative group ${
                    isSelected
                      ? 'bg-indigo-50/50 border-indigo-200 shadow-sm'
                      : 'bg-white hover:bg-slate-50/80 border-slate-100 hover:border-slate-200'
                  }`}
                >
                  {/* Small Cover image placeholder */}
                  <img
                    src={b.coverUrl || 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=100&q=80'}
                    alt={b.title}
                    className="w-10 h-13 object-cover rounded shadow-sm border border-slate-200/50"
                  />

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className={`text-xs font-bold truncate ${isSelected ? 'text-indigo-900' : 'text-slate-800'}`}>
                        {b.title}
                      </h4>
                      <button
                        onClick={(e) => handleDeleteBook(b.id, e)}
                        className={`p-1 rounded-lg transition-all flex items-center gap-1.5 shrink-0 select-none ${
                          deleteConfirmId === b.id
                            ? 'opacity-100 bg-rose-600 text-white hover:bg-rose-700 px-2 py-0.5 font-bold text-[9px]'
                            : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                        }`}
                        title={deleteConfirmId === b.id ? "再次点击以确认删除" : "删除记录"}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deleteConfirmId === b.id && "确认删除"}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>著者: {b.author || '未知'}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[8px] font-bold ${getBookTypeBadge(b.bookType)}`}>
                        {getBookTypeName(b.bookType)}
                      </span>
                    </div>

                    {/* Completion indicator */}
                    <div className="flex items-center justify-between pt-1 text-[9px]">
                      <span className="font-semibold text-slate-400">{b.chapters.length} 章节树</span>
                      <span className={`font-bold font-mono ${
                        b.status === 'completed' ? 'text-emerald-600' :
                        b.status === 'processing' ? 'text-amber-600 animate-pulse' :
                        b.status === 'failed' ? 'text-rose-500' : 'text-slate-500'
                      }`}>
                        {b.status === 'completed' ? '✓ DoD通过' :
                         b.status === 'processing' ? '⟳ 内外循环中' :
                         b.status === 'failed' ? '⚠️ 人工介入' : '○ 待分析'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {books.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                <BookOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                书籍图谱库为空，点击右上角添加新书开始体验。
              </div>
            )}
          </div>
        </aside>

        {/* Right Main Panel */}
        <main className="flex-1 overflow-y-auto h-full flex flex-col">
          
          {/* Creating state */}
          {isCreating ? (
            <div className="max-w-3xl mx-auto w-full space-y-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 overflow-y-auto">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-2">
                <h2 className="text-xl font-extrabold text-slate-800">导入并配置新书籍图谱任务</h2>
                <span className="bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-md text-xs font-semibold border border-indigo-100">DoD Config</span>
              </div>
              <BookUpload
                onBookCreated={handleBookCreated}
                isLoading={isLoading}
              />
            </div>
          ) : selectedBook ? (
            /* Selected Book Detail view */
            <div className="flex flex-col h-full space-y-6">
              
              {/* Header card info */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row items-center gap-5 shrink-0">
                <img
                  src={selectedBook.coverUrl || 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=100&q=80'}
                  alt={selectedBook.title}
                  className="w-14 h-18 object-cover rounded-lg border border-slate-200 shadow"
                />
                <div className="flex-1 space-y-1.5 text-center sm:text-left min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h3 className="text-lg font-extrabold text-slate-800 truncate">
                      {selectedBook.title}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getBookTypeBadge(selectedBook.bookType)}`}>
                      {getBookTypeName(selectedBook.bookType)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">著者：{selectedBook.author || '未知作者'}</p>
                  <p className="text-xs text-slate-500 line-clamp-1 max-w-2xl">{selectedBook.description}</p>
                </div>
              </div>

              {/* Central Detail panel with tabs */}
              <div className="flex-1 overflow-hidden">
                <BookDetail
                  book={selectedBook}
                  isProcessing={isProcessing}
                  onStartProcessing={handleStartProcessing}
                  onStartResumeProcessing={handleResumeProcessing}
                  onPauseProcessing={handlePauseProcessing}
                  onRetryChapter={handleRetryChapter}
                  onForceCompleteChapter={handleForceCompleteChapter}
                  onSkipChapter={handleSkipChapter}
                  onConfirmChapterKnowledge={handleConfirmChapterKnowledge}
                />
              </div>

            </div>
          ) : (
            /* Welcome Empty state - Explaining Dual Loop */
            <div className="max-w-4xl mx-auto w-full my-auto space-y-8 py-10 select-none">
              <div className="text-center space-y-3">
                <div className="h-14 w-14 rounded-2xl bg-indigo-600/10 text-indigo-600 flex items-center justify-center mx-auto shadow-sm">
                  <Layers className="h-8 w-8 text-indigo-600" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-800 sm:text-2xl">
                  欢迎使用双循环迭代式书籍知识图谱系统
                </h3>
                <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                  本方案针对“知识提取稀疏与章节遗漏”的核心痛点，在传统大模型单次检索基础上，融入了**工程级内循环、外循环、DoD(Definition of Done)硬性指标校验**机制。
                </p>
              </div>

              {/* Core Mechanism Flow Chart */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 text-center space-y-3 shadow-sm">
                  <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto font-bold font-mono">
                    01
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">章节强制切分 (Chunking)</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    以章节、篇目为最原子单位进行提取。禁止跨章节混提或强总结合并，杜绝大模型在长文本处理中常有的注意力坍塌。
                  </p>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-indigo-200 text-center space-y-3 ring-2 ring-indigo-600/5 shadow-sm">
                  <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto font-bold font-mono">
                    02
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">内循环 DoD 校验 (Intra-Loop)</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    对单章进行穷举提取后，强校验“节点密度达标”及“引用逻辑闭环”。不通过时将诊断反馈注入提示词重新调用，至多自动治疗3次。
                  </p>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 text-center space-y-3 shadow-sm">
                  <div className="h-10 w-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto font-bold font-mono">
                    03
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">外循环全局融合 (Inter-Loop)</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    全章节处理通过后，统一对齐同义异名概念。对先前提出的未解答疑问进行跨章溯源与因果闭补，进行一致性闭环及逻辑悖论诊断。
                  </p>
                </div>
              </div>

              {/* Getting started tips */}
              <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md border border-slate-800">
                <div className="flex items-center gap-3">
                  <Compass className="h-6 w-6 text-indigo-400 shrink-0" />
                  <div>
                    <h5 className="font-bold text-sm">想要立即见证双循环机制吗？</h5>
                    <p className="text-[11px] text-slate-300">我们在左侧“历史图谱库”中预载了《机器学习基础》与《百年孤独》精选文案章节！</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (books.length > 0) setSelectedBookId(books[0].id);
                  }}
                  className="flex items-center gap-1.5 bg-white text-indigo-900 hover:bg-slate-100 font-bold px-4 py-2.5 rounded-xl shadow whitespace-nowrap transition-colors text-xs"
                >
                  点击开启范例演示
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

            </div>
          )}

        </main>

      </div>
    </div>
  );
}
