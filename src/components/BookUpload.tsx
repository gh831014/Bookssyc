import React, { useState } from 'react';
import { BookOpen, Upload, Search, Compass, Layers, Sliders, ChevronRight, FileText, Check, AlertCircle, FileUp, Loader2, Trash2, Paperclip } from 'lucide-react';
import { Book } from '../types';

interface BookUploadProps {
  onBookCreated: (bookData: any) => void;
  isLoading: boolean;
}

export default function BookUpload({ onBookCreated, isLoading }: BookUploadProps) {
  const [activeTab, setActiveTab] = useState<'sample' | 'paste' | 'search' | 'upload'>('sample');

  // Paste state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [bookType, setBookType] = useState<'novel' | 'technical' | 'legal' | 'poetry' | 'philosophy' | 'general'>('technical');
  const [rawText, setRawText] = useState('');
  const [splitStrategy, setSplitStrategy] = useState<'auto' | 'newline'>('auto');

  // DoD config states
  const [minNodesPer500Words, setMinNodesPer500Words] = useState(5);
  const [enableLogicalClosure, setEnableLogicalClosure] = useState(true);
  const [maxRetries, setMaxRetries] = useState(3);
  const [modelEngine, setModelEngine] = useState<'gemini' | 'deepseek'>('gemini');

  // File upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileParsing, setFileParsing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState('');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDownloadingText, setIsDownloadingText] = useState(false);
  const [downloadingStatus, setDownloadingStatus] = useState('');

  // Sample quick select books
  const SAMPLES = [
    {
      title: '《机器学习基础精讲》',
      author: '阿尔法教授',
      bookType: 'technical',
      description: '适合理科及AI专业：涵盖监督学习、非监督学习、聚类回归、主成分降维（PCA）以及卷积神经网络（CNN）的核心层级依赖关系。',
      chapterCount: 3,
      id: 'sample-ml-intro',
      coverUrl: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=400&q=80'
    },
    {
      title: '《百年孤独》 (经典文学精编)',
      author: '加西亚·马尔克斯',
      bookType: 'novel',
      description: '适合文科及小说专业：包含布恩迪亚家族的宿命、马孔多小镇的冰块洗礼及荒诞奇异的生锈大帆船探险线索。',
      chapterCount: 2,
      id: 'sample-novel-solitude',
      coverUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&q=80'
    }
  ];

  // Robust helper to split text into chapters based on headers
  const splitTextIntoChapters = (text: string, strategy: 'auto' | 'newline'): { title: string; rawText: string }[] => {
    if (strategy !== 'auto') {
      const paragraphs = text.split('\n').filter(p => p.trim().length > 30);
      const targetPartsCount = Math.min(15, Math.max(3, Math.ceil(text.length / 3000)));
      const chunkSize = Math.max(1, Math.ceil(paragraphs.length / targetPartsCount));
      const result: { title: string; rawText: string }[] = [];
      for (let i = 0; i < paragraphs.length; i += chunkSize) {
        const chunk = paragraphs.slice(i, i + chunkSize).join('\n\n');
        result.push({
          title: `第 ${result.length + 1} 部分`,
          rawText: chunk
        });
      }
      return result;
    }

    const regex = /(?:^|\n)\s*(第\s*[一二三四五六七八九十百0-9]+\s*[章节回世部分篇讲座卷])([^\n]{1,80})(?=\n|$)/g;
    const matches: { index: number; fullMatch: string; header: string; title: string }[] = [];
    
    let match;
    regex.lastIndex = 0;
    while ((match = regex.exec(text)) !== null) {
      matches.push({
        index: match.index,
        fullMatch: match[0],
        header: match[1].trim(),
        title: match[2].trim()
      });
    }

    if (matches.length === 0) {
      const englishRegex = /(?:^|\n)\s*(Chapter\s*[0-9]+)([^\n]{1,80})(?=\n|$)/ig;
      englishRegex.lastIndex = 0;
      while ((match = englishRegex.exec(text)) !== null) {
        matches.push({
          index: match.index,
          fullMatch: match[0],
          header: match[1].trim(),
          title: match[2].trim()
        });
      }
    }

    if (matches.length <= 1) {
      const chunks = text.split(/\n{3,}/).filter(chunk => chunk.trim().length > 50);
      if (chunks.length > 1) {
        return chunks.map((chunk, idx) => {
          const lines = chunk.trim().split('\n');
          let title = `第 ${idx + 1} 部分`;
          let content = chunk.trim();
          if (lines[0].length < 50 && lines.length > 1) {
            title = lines[0].trim();
            content = lines.slice(1).join('\n').trim();
          }
          return { title, rawText: content };
        });
      }
      
      const paragraphs = text.split('\n').filter(p => p.trim().length > 30);
      if (paragraphs.length >= 6) {
        const targetPartsCount = Math.min(15, Math.max(3, Math.ceil(text.length / 3000)));
        const chunkSize = Math.max(1, Math.ceil(paragraphs.length / targetPartsCount));
        const result: { title: string; rawText: string }[] = [];
        for (let i = 0; i < paragraphs.length; i += chunkSize) {
          const chunk = paragraphs.slice(i, i + chunkSize).join('\n\n');
          result.push({
            title: `第 ${result.length + 1} 章节`,
            rawText: chunk
          });
        }
        return result;
      }

      return [{
        title: '全文核心内容',
        rawText: text.trim()
      }];
    }

    const result: { title: string; rawText: string }[] = [];
    const firstMatch = matches[0];
    if (firstMatch.index > 50) {
      const introText = text.substring(0, firstMatch.index).trim();
      if (introText.length > 50) {
        result.push({
          title: '引言 / 前言背景',
          rawText: introText
        });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const current = matches[i];
      const next = matches[i + 1];
      
      const startIdx = current.index + current.fullMatch.length;
      const endIdx = next ? next.index : text.length;
      const chunkText = text.substring(startIdx, endIdx).trim();
      
      let titleStr = current.header;
      if (current.title) {
        const cleanedTitle = current.title.replace(/^[:：\s,，-]+/, '').trim();
        if (cleanedTitle) {
          titleStr += `：${cleanedTitle}`;
        }
      }
      
      result.push({
        title: titleStr,
        rawText: chunkText
      });
    }

    return result;
  };

  // Auto split paste text into chapters
  const handleCreatePasteBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !rawText) {
      alert('请填入书籍标题并贴入内容。');
      return;
    }

    const parsedChapters = splitTextIntoChapters(rawText, splitStrategy);

    onBookCreated({
      title,
      author,
      description,
      bookType,
      chapters: parsedChapters,
      config: {
        minNodesPer500Words,
        enableLogicalClosure,
        maxRetries,
        modelEngine
      }
    });

    // Reset inputs
    setTitle('');
    setAuthor('');
    setRawText('');
    setDescription('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const processFile = (file: File) => {
    const dotIndex = file.name.lastIndexOf('.');
    if (dotIndex === -1) {
      setFileError('无法识别的文件格式。仅支持 .pdf 与 .md 格式文件。');
      setSelectedFile(null);
      setExtractedText('');
      return;
    }

    const extension = file.name.substring(dotIndex).toLowerCase();
    if (extension !== '.pdf' && extension !== '.md') {
      setFileError('不支持该文件格式。仅支持 .pdf 与 .md 格式文件。');
      setSelectedFile(null);
      setExtractedText('');
      return;
    }

    setSelectedFile(file);
    setFileError(null);
    setFileParsing(true);
    setExtractedText('');

    // Pre-fill metadata based on file name
    const nameWithoutExt = file.name.substring(0, dotIndex);
    setTitle(nameWithoutExt);
    setAuthor('本地导入');
    setDescription(`从本地导入的文件: ${file.name}`);

    if (extension === '.md') {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          if (!text.trim()) {
            throw new Error('Markdown 文件内容为空');
          }
          setExtractedText(text);
          setFileParsing(false);
        } catch (err: any) {
          setFileError(err.message || '读取 Markdown 文件失败');
          setFileParsing(false);
        }
      };
      reader.onerror = () => {
        setFileError('读取 Markdown 文件失败');
        setFileParsing(false);
      };
      reader.readAsText(file);
    } else if (extension === '.pdf') {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const dataUrl = e.target?.result as string;
          const base64 = dataUrl.split(',')[1];
          
          const res = await fetch('/api/parse-pdf', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ fileBase64: base64 })
          });

          if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error || '服务器解析 PDF 失败');
          }

          const data = await res.json();
          if (!data.text || !data.text.trim()) {
            throw new Error('未能在 PDF 文件中提取出有效的文本内容。可能是扫描件或受保护的文件。');
          }

          setExtractedText(data.text);
        } catch (err: any) {
          console.error(err);
          setFileError(err.message || '解析 PDF 失败');
        } finally {
          setFileParsing(false);
        }
      };
      reader.onerror = () => {
        setFileError('读取文件失败');
        setFileParsing(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateFileBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !extractedText) {
      alert('请确保已输入书籍标题并成功解析了文件。');
      return;
    }

    const parsedChapters = splitTextIntoChapters(extractedText, splitStrategy);

    onBookCreated({
      title,
      author,
      description,
      bookType,
      chapters: parsedChapters,
      config: {
        minNodesPer500Words,
        enableLogicalClosure,
        maxRetries,
        modelEngine
      }
    });

    // Reset inputs
    setTitle('');
    setAuthor('');
    setRawText('');
    setDescription('');
    setExtractedText('');
    setSelectedFile(null);
  };

  const handleSearchBooks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery) return;

    setIsSearching(true);
    setSearchResults([]);
    try {
      const res = await fetch('/api/public-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery })
      });
      if (!res.ok) {
        throw new Error('联机检索资源失败，请重试');
      }
      const data = await res.json();
      setSearchResults(data);
    } catch (err: any) {
      console.error(err);
      alert(err.message || '检索失败，请检查网络并重试');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = async (bookResult: any) => {
    setIsDownloadingText(true);
    setDownloadingStatus('正在连接微信读书与公版库通道...');

    try {
      const fullChapters: { title: string; rawText: string }[] = [];
      
      for (let i = 0; i < bookResult.chapters.length; i++) {
        const ch = bookResult.chapters[i];
        setDownloadingStatus(`[${i + 1}/${bookResult.chapters.length}] 正在全量获取章节: ${ch.title}...`);
        
        const res = await fetch('/api/public-fetch-chapter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookTitle: bookResult.title,
            chapterTitle: ch.title,
            author: bookResult.author
          })
        });

        if (!res.ok) {
          throw new Error(`获取章节 “${ch.title}” 的原文失败`);
        }

        const data = await res.json();
        fullChapters.push({
          title: ch.title,
          rawText: data.text || ''
        });
      }

      setDownloadingStatus('所有章节正文全量获取成功！正在导入深度分析引擎...');

      // Inform parent that a completely parsed book is created
      onBookCreated({
        title: bookResult.title,
        author: bookResult.author,
        description: bookResult.description,
        bookType: bookResult.bookType,
        chapters: fullChapters,
        config: {
          minNodesPer500Words,
          enableLogicalClosure,
          maxRetries,
          modelEngine
        }
      });
    } catch (err: any) {
      console.error(err);
      alert(err.message || '下载章节正文失败，请重试');
    } finally {
      setIsDownloadingText(false);
      setDownloadingStatus('');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col">
      
      {/* Sidebar Sub-Tabs */}
      <div className="flex border-b border-slate-100 bg-slate-50/50 p-2 gap-1.5 shrink-0 select-none flex-wrap">
        <button
          onClick={() => setActiveTab('sample')}
          className={`flex-1 min-w-[80px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold transition-all rounded-xl border ${
            activeTab === 'sample' 
              ? 'text-indigo-600 border-slate-200 bg-white shadow-sm' 
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <Compass className="h-4 w-4" />
          范例演示
        </button>
        <button
          onClick={() => setActiveTab('paste')}
          className={`flex-1 min-w-[80px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold transition-all rounded-xl border ${
            activeTab === 'paste' 
              ? 'text-indigo-600 border-slate-200 bg-white shadow-sm' 
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <FileText className="h-4 w-4" />
          贴入文本
        </button>
        <button
          onClick={() => setActiveTab('upload')}
          className={`flex-1 min-w-[80px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold transition-all rounded-xl border ${
            activeTab === 'upload' 
              ? 'text-indigo-600 border-slate-200 bg-white shadow-sm' 
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <FileUp className="h-4 w-4" />
          文件导入
        </button>
        <button
          onClick={() => setActiveTab('search')}
          className={`flex-1 min-w-[80px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold transition-all rounded-xl border ${
            activeTab === 'search' 
              ? 'text-indigo-600 border-slate-200 bg-white shadow-sm' 
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <Search className="h-4 w-4" />
          公版检索
        </button>
      </div>

      <div className="p-5 flex-1 overflow-y-auto space-y-5">

        {/* Tab 1: Quick Samples */}
        {activeTab === 'sample' && (
          <div className="space-y-4">
            <div className="bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-100 flex items-start gap-2.5">
              <BookOpen className="h-5 w-5 text-indigo-600 mt-0.5" />
              <p className="text-xs text-indigo-800 leading-relaxed">
                <strong>双引擎极速演示</strong>：以下预载了带有丰富因果和逻辑结构的中文字段案例。无需寻找书籍，直接点击卡片，即可拉起双循环 AI 引擎进行精细度扫描！
              </p>
            </div>

            <div className="space-y-3">
              {SAMPLES.map((sample) => (
                <div
                  key={sample.id}
                  onClick={() => onBookCreated(sample)}
                  className="flex gap-4 p-4 rounded-2xl border border-slate-200/60 hover:border-indigo-500 hover:shadow-sm cursor-pointer transition-all group bg-white"
                >
                  <img
                    src={sample.coverUrl}
                    alt={sample.title}
                    className="w-16 h-20 object-cover rounded-xl border border-slate-100 shadow-sm"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-800 group-hover:text-indigo-600 text-sm">
                        {sample.title}
                      </h4>
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg font-bold font-mono">
                        {sample.chapterCount} 章节
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">作者：{sample.author}</p>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {sample.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Paste Raw Text */}
        {activeTab === 'paste' && (
          <form onSubmit={handleCreatePasteBook} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase">书名 / 篇目</label>
                <input
                  type="text"
                  placeholder="如: 《资本论导读》"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase">著者 / 讲师</label>
                <input
                  type="text"
                  placeholder="如: 卡尔·马克思"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors"
                  value={author}
                  onChange={e => setAuthor(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">简短描述</label>
              <textarea
                placeholder="对该书或分析重点的描述（将写入元数据）"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors h-14 resize-none"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase">领域类型 (决定提示词偏向)</label>
                <select
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                  value={bookType}
                  onChange={e => setBookType(e.target.value as any)}
                >
                  <option value="technical">技术讲义 / 学术论文</option>
                  <option value="novel">叙事小说 / 经典名著</option>
                  <option value="legal">法律条款 / 合规协议</option>
                  <option value="philosophy">哲学论著 / 逻辑辩证</option>
                  <option value="poetry">诗歌赏析 / 艺术修辞</option>
                  <option value="general">通用说明 / 新闻杂记</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase">章节切分策略</label>
                <select
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                  value={splitStrategy}
                  onChange={e => setSplitStrategy(e.target.value as any)}
                >
                  <option value="auto">自动识别 (按 "第一章" 或标题拆分)</option>
                  <option value="newline">段落切分 (均匀拆分出3块)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase">正文段落粘贴 (章节需包含在内)</label>
              <textarea
                placeholder="在此贴入一章或多章文本。例如：
第一章：物权的设定
物权包括所有权、用益物权和担保物权...

第二章：物权的效力
物权的设立自登记时发生效力..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors h-40 font-sans"
                value={rawText}
                onChange={e => setRawText(e.target.value)}
                required
              />
            </div>

            {/* Config Box Collapse */}
            <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 space-y-3 shadow-inner">
              <div className="flex items-center gap-1.5 text-slate-700">
                <Sliders className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-bold">DoD 校验硬性指标配置</span>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[11px] font-medium text-slate-500">
                  <span>单章提取密度 (至少提取节点数/500字)</span>
                  <span className="font-bold text-indigo-600">{minNodesPer500Words} 个</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="40"
                  className="w-full accent-indigo-600 cursor-pointer animate-none"
                  value={minNodesPer500Words}
                  onChange={e => setMinNodesPer500Words(parseInt(e.target.value))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">自动重试极限</span>
                  <select
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none"
                    value={maxRetries}
                    onChange={e => setMaxRetries(parseInt(e.target.value))}
                  >
                    <option value="1">最多 1 次重试</option>
                    <option value="2">最多 2 次重试</option>
                    <option value="3">最多 3 次 (推荐)</option>
                    <option value="5">最多 5 次</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">逻辑推理双引擎</span>
                  <select
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none"
                    value={modelEngine}
                    onChange={e => setModelEngine(e.target.value as any)}
                  >
                    <option value="gemini">Gemini 3.5 (免费快速)</option>
                    <option value="deepseek">DeepSeek Pro (复杂推理)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1.5">
                <input
                  type="checkbox"
                  id="enableLogical"
                  checked={enableLogicalClosure}
                  onChange={e => setEnableLogicalClosure(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 animate-none"
                />
                <label htmlFor="enableLogical" className="text-xs text-slate-600 cursor-pointer select-none">
                  开启严格逻辑闭环校验 (严禁关系悬空)
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1 shadow-sm disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              <Upload className="h-4 w-4" />
              解析并导入章节树
            </button>
          </form>
        )}

        {/* Tab 4: File Upload */}
        {activeTab === 'upload' && (
          <div className="space-y-4 animate-fadeIn">
            {!selectedFile ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                  dragOver
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : 'border-slate-200 hover:border-indigo-400 hover:bg-slate-50/30'
                }`}
                onClick={() => document.getElementById('file-upload-input')?.click()}
              >
                <input
                  id="file-upload-input"
                  type="file"
                  accept=".pdf,.md"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <FileUp className="h-10 w-10 text-slate-400 mx-auto mb-3 group-hover:text-indigo-500" />
                <p className="text-xs font-bold text-slate-700">拖拽 PDF 或 Markdown 文件到此处，或点击浏览文件</p>
                <p className="text-[10px] text-slate-400 mt-1">支持扩展名: .pdf, .md (单个文件最大 10MB)</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-150">
                  <div className="flex items-center gap-3">
                    <Paperclip className="h-5 w-5 text-indigo-600" />
                    <div>
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{selectedFile.name}</p>
                      <p className="text-[10px] text-slate-400">
                        大小: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • 格式:{' '}
                        {selectedFile.name.split('.').pop()?.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  {!fileParsing && (
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setExtractedText('');
                        setFileError(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="清除文件"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {fileParsing && (
                  <div className="bg-indigo-50/50 border border-indigo-100 p-6 rounded-xl flex flex-col items-center justify-center gap-2">
                    <Loader2 className="h-6 w-6 text-indigo-600 animate-spin" />
                    <p className="text-xs text-indigo-800 font-bold">正在提取与解析文件文本...</p>
                    <p className="text-[10px] text-indigo-600">双循环引擎准备就绪</p>
                  </div>
                )}

                {fileError && (
                  <div className="bg-rose-50 border border-rose-100 p-4 rounded-xl flex items-start gap-2.5">
                    <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-rose-800">解析文件失败</p>
                      <p className="text-[10px] text-rose-600 leading-relaxed mt-0.5">{fileError}</p>
                      <button
                        onClick={() => {
                          setSelectedFile(null);
                          setExtractedText('');
                          setFileError(null);
                        }}
                        className="text-[10px] text-indigo-600 hover:underline font-bold mt-2"
                      >
                        重新选择文件
                      </button>
                    </div>
                  </div>
                )}

                {extractedText && !fileParsing && (
                  <form onSubmit={handleCreateFileBook} className="space-y-4">
                    <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-xl flex items-start gap-2.5">
                      <Check className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0 animate-pulse" />
                      <div>
                        <p className="text-xs font-bold text-emerald-800">文本提取成功</p>
                        <p className="text-[10px] text-emerald-600">共提取了 {extractedText.length} 个字符，可以开始导入并分析</p>
                      </div>
                    </div>

                    {/* Extracted Text Preview Box */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">文本内容预览 (前 200 字)</label>
                      <div className="w-full p-3 text-[11px] bg-slate-50 text-slate-600 border border-slate-200 rounded-xl max-h-20 overflow-y-auto font-mono">
                        {extractedText.substring(0, 200)}
                        {extractedText.length > 200 ? '...' : ''}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase">书名 / 篇目</label>
                        <input
                          type="text"
                          placeholder="如: 《资本论导读》"
                          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors"
                          value={title}
                          onChange={e => setTitle(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase">著者 / 讲师</label>
                        <input
                          type="text"
                          placeholder="如: 卡尔·马克思"
                          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors"
                          value={author}
                          onChange={e => setAuthor(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">简短描述</label>
                      <textarea
                        placeholder="对该书或分析重点的描述（将写入元数据）"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors h-14 resize-none"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase">领域类型 (决定提示词偏向)</label>
                        <select
                          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                          value={bookType}
                          onChange={e => setBookType(e.target.value as any)}
                        >
                          <option value="technical">技术讲义 / 学术论文</option>
                          <option value="novel">叙事小说 / 经典名著</option>
                          <option value="legal">法律条款 / 合规协议</option>
                          <option value="philosophy">哲学论著 / 逻辑辩证</option>
                          <option value="poetry">诗歌赏析 / 艺术修辞</option>
                          <option value="general">通用说明 / 新闻杂记</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-500 uppercase">章节切分策略</label>
                        <select
                          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                          value={splitStrategy}
                          onChange={e => setSplitStrategy(e.target.value as any)}
                        >
                          <option value="auto">自动识别 (按 "第一章" 或标题拆分)</option>
                          <option value="newline">段落切分 (均匀拆分出3块)</option>
                        </select>
                      </div>
                    </div>

                    {/* Config Box Collapse */}
                    <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 space-y-3 shadow-inner">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Sliders className="h-4 w-4 text-indigo-600" />
                        <span className="text-xs font-bold">DoD 校验硬性指标配置</span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] font-medium text-slate-500">
                          <span>单章提取密度 (至少提取节点数/500字)</span>
                          <span className="font-bold text-indigo-600">{minNodesPer500Words} 个</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="40"
                          className="w-full accent-indigo-600 cursor-pointer animate-none"
                          value={minNodesPer500Words}
                          onChange={e => setMinNodesPer500Words(parseInt(e.target.value))}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase block">自动重试极限</span>
                          <select
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none"
                            value={maxRetries}
                            onChange={e => setMaxRetries(parseInt(e.target.value))}
                          >
                            <option value="1">最多 1 次重试</option>
                            <option value="2">最多 2 次重试</option>
                            <option value="3">最多 3 次 (推荐)</option>
                            <option value="5">最多 5 次</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase block">逻辑推理双引擎</span>
                          <select
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none"
                            value={modelEngine}
                            onChange={e => setModelEngine(e.target.value as any)}
                          >
                            <option value="gemini">Gemini 3.5 (免费快速)</option>
                            <option value="deepseek">DeepSeek Pro (复杂推理)</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1.5">
                        <input
                          type="checkbox"
                          id="enableLogicalFile"
                          checked={enableLogicalClosure}
                          onChange={e => setEnableLogicalClosure(e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 animate-none"
                        />
                        <label htmlFor="enableLogicalFile" className="text-xs text-slate-600 cursor-pointer select-none">
                          开启严格逻辑闭环校验 (严禁关系悬空)
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1 shadow-sm disabled:bg-slate-300 disabled:cursor-not-allowed"
                    >
                      <Upload className="h-4 w-4" />
                      开始智能解析并生成图谱
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Gutenberg Search */}
        {activeTab === 'search' && (
          <div className="space-y-4">
            <div className="bg-indigo-50/60 border border-indigo-50 p-3 rounded-xl flex items-start gap-2.5">
              <Compass className="h-4 w-4 text-indigo-600 mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="text-[11px] font-bold text-indigo-900">微信读书 & 公版联机全量分析</p>
                <p className="text-[10px] text-indigo-600 leading-normal">
                  已打通微信读书公版接口与古登堡经典数据库。输入书名可提取完整章节原文进行多重循环分析，坚决不进行模拟。
                </p>
              </div>
            </div>

            <form onSubmit={handleSearchBooks} className="flex gap-2">
              <input
                type="text"
                placeholder="搜索三国演义、阿Q正传、物种起源、论语..."
                className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                disabled={isDownloadingText}
              />
              <button
                type="submit"
                disabled={isSearching || isDownloadingText}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all flex items-center justify-center disabled:bg-slate-300 disabled:cursor-not-allowed"
              >
                {isSearching ? '检索中...' : '搜索'}
              </button>
            </form>

            {isDownloadingText && (
              <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl flex flex-col items-center justify-center text-center space-y-2.5 animate-pulse">
                <Loader2 className="h-6 w-6 text-indigo-600 animate-spin" />
                <p className="text-xs font-bold text-indigo-950">公版下载通道已连通</p>
                <p className="text-[11px] text-indigo-600 font-mono leading-relaxed bg-white/75 px-3 py-1.5 rounded-xl border border-indigo-100/50 w-full truncate">
                  {downloadingStatus}
                </p>
              </div>
            )}

            <div className="space-y-2 max-h-[360px] overflow-y-auto">
              {searchResults.map((bookResult, idx) => (
                <div
                  key={idx}
                  onClick={() => !isDownloadingText && handleSelectSearchResult(bookResult)}
                  className={`p-4 bg-slate-50/50 rounded-2xl border border-slate-150 hover:border-indigo-500/80 hover:bg-white cursor-pointer transition-all flex items-center justify-between group ${isDownloadingText ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <div className="space-y-1 max-w-[85%]">
                    <h5 className="text-xs font-bold text-slate-800 group-hover:text-indigo-600">
                      {bookResult.title}
                    </h5>
                    <p className="text-[10px] text-slate-400">著/编译：{bookResult.author}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-1">{bookResult.description}</p>
                    <div className="flex gap-1.5 pt-1">
                      {bookResult.chapters?.map((ch: any, cidx: number) => (
                        <span key={cidx} className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                          {ch.title.split('：')[0]}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600" />
                </div>
              ))}

              {searchResults.length === 0 && !isSearching && !isDownloadingText && (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <Search className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  输入关键字，自动从公版云接口提取大纲并下载真实正文进行多圈深度关联分析。
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
