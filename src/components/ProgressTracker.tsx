import React, { useState } from 'react';
import { AlertCircle, CheckCircle, Clock, Play, RotateCw, ShieldAlert, Sparkles, AlertTriangle, Eye, EyeOff, Pause, XCircle } from 'lucide-react';
import { KnowledgeNode, KnowledgeRelation } from '../types';
import KnowledgeCurationPanel from './KnowledgeCurationPanel';

interface ChapterProgress {
  chapterIndex: number;
  title: string;
  status: 'pending' | 'extracting' | 'dod_failed' | 'completed' | 'pending_review';
  nodeCount: number;
  retryCount: number;
  logs: string[];
  nodes: KnowledgeNode[];
  relations: KnowledgeRelation[];
}

interface ProgressTrackerProps {
  bookId: string;
  isProcessing: boolean;
  bookStatus: string;
  chapters: ChapterProgress[];
  modelEngine: 'gemini' | 'deepseek';
  onStartProcessing: () => void;
  onStartResumeProcessing: () => void;
  onPauseProcessing: () => void;
  onRetryChapter: (chapterIndex: number) => void;
  onForceCompleteChapter: (chapterIndex: number) => void;
  onSkipChapter: (chapterIndex: number) => void;
  onConfirmChapterKnowledge: (chapterIndex: number, nodes: KnowledgeNode[], relations: KnowledgeRelation[]) => Promise<void>;
}

export default function ProgressTracker({
  bookId,
  isProcessing,
  bookStatus,
  chapters,
  modelEngine,
  onStartProcessing,
  onStartResumeProcessing,
  onPauseProcessing,
  onRetryChapter,
  onForceCompleteChapter,
  onSkipChapter,
  onConfirmChapterKnowledge
}: ProgressTrackerProps) {
  const [expandedChapterIndex, setExpandedChapterIndex] = useState<number | null>(null);
  const [curatingChapterIndex, setCuratingChapterIndex] = useState<number | null>(null);

  const completedCount = chapters.filter(c => c.status === 'completed').length;
  const totalCount = chapters.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Auto open curation panel if a chapter enters pending_review and no other panel is open
  React.useEffect(() => {
    const pendingCh = chapters.find(c => c.status === 'pending_review');
    if (pendingCh && curatingChapterIndex === null) {
      setCuratingChapterIndex(pendingCh.chapterIndex);
    }
  }, [chapters, curatingChapterIndex]);

  const toggleExpandLogs = (index: number) => {
    setExpandedChapterIndex(prev => (prev === index ? null : index));
  };

  const getChapterStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-emerald-200">
            <CheckCircle className="h-3 w-3" />
            DoD 通过
          </span>
        );
      case 'pending_review':
        return (
          <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-indigo-200 animate-pulse">
            <Sparkles className="h-3 w-3" />
            待人工确认
          </span>
        );
      case 'extracting':
        return (
          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-amber-200 animate-pulse">
            <RotateCw className="h-3 w-3 animate-spin" />
            内循环补全中
          </span>
        );
      case 'dod_failed':
        return (
          <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-rose-200">
            <ShieldAlert className="h-3 w-3" />
            DoD 失败 (需介入)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 bg-slate-50 text-slate-500 px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200">
            <Clock className="h-3 w-3" />
            等待提取
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Control Banner & Quick Stats */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-md border border-slate-850 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-5 w-5 text-indigo-400 animate-pulse" />
            <h3 className="font-bold text-lg">
              {bookStatus === 'completed' ? '知识图谱已圆满生成' : isProcessing ? '双循环引擎深度扫描中' : '双循环迭代提取系统'}
            </h3>
          </div>
          <p className="text-slate-300 text-xs max-w-xl leading-relaxed">
            【内循环】强制逐段深度扫描，遇到实体拼写、虚假引用、节点密度不足自动重试校正。【外循环】全书汇总，合并同义异构概念并自闭合悬空逻辑。
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] text-slate-400 uppercase">当前推理引擎</div>
            <div className="text-xs font-semibold bg-indigo-500/20 text-indigo-300 px-2.5 py-1 rounded-lg border border-indigo-500/30">
              {modelEngine === 'deepseek' ? 'DeepSeek v4 Pro' : 'Gemini 3.5 Flash'}
            </div>
          </div>

          {bookStatus !== 'completed' && !isProcessing && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {completedCount > 0 && completedCount < totalCount ? (
                <>
                  <button
                    onClick={onStartResumeProcessing}
                    className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold px-4 py-2.5 rounded-xl shadow transition-colors text-xs sm:text-sm whitespace-nowrap"
                    title="跳过已完成章节，继续提取未完结的章节"
                  >
                    <Play className="h-4 w-4" />
                    继续提取 (断点续传)
                  </button>
                  <button
                    onClick={onStartProcessing}
                    className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold px-4 py-2.5 rounded-xl border border-rose-500 shadow transition-all text-xs sm:text-sm whitespace-nowrap"
                    title="清空所有已提取的知识点，从头重新开始一键重启提取"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    一键重启提取 (重置)
                  </button>
                </>
              ) : (
                <button
                  onClick={onStartProcessing}
                  className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow transition-colors text-sm whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  启动双循环提取
                </button>
              )}
            </div>
          )}

          {isProcessing && (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 bg-amber-500/20 text-amber-300 font-bold px-4 py-2.5 rounded-xl border border-amber-500/30 text-xs sm:text-sm animate-pulse">
                <RotateCw className="h-4 w-4 animate-spin" />
                正在生成图谱...
              </div>
              <button
                onClick={onPauseProcessing}
                className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold px-3.5 py-2.5 rounded-xl shadow transition-colors text-xs sm:text-sm whitespace-nowrap"
                title="暂停双循环提取引擎"
              >
                <Pause className="h-4 w-4" />
                暂停
              </button>
            </div>
          )}

          {bookStatus === 'completed' && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-emerald-500/20 text-emerald-300 font-bold px-4 py-2.5 rounded-xl border border-emerald-500/30 text-xs sm:text-sm">
                <CheckCircle className="h-4 w-4" />
                全书分析已完成
              </div>
              <button
                onClick={onStartProcessing}
                className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold px-4 py-2.5 rounded-xl border border-rose-500 shadow transition-all text-xs sm:text-sm whitespace-nowrap"
                title="清空所有已提取的知识点，一键从第一章重新开始提取"
              >
                <RotateCw className="h-3.5 w-3.5 animate-spin-slow" />
                一键重启全书提取
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Big Interactive Progress Progress Bar */}
      <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex justify-between text-xs font-bold text-slate-600 mb-2">
          <span>全书章节分析进度</span>
          <span>{completedCount} / {totalCount} 章节已完成 ({percent}%)</span>
        </div>
        <div className="w-full bg-slate-200/60 h-2.5 rounded-full overflow-hidden">
          <div 
            className="bg-indigo-600 h-full transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Timeline Chapter Queue */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          内循环提取序列 ({totalCount} 个任务)
        </h4>

        <div className="space-y-3">
          {chapters.map((chapter) => {
            const isExpanded = expandedChapterIndex === chapter.chapterIndex;
            return (
              <div 
                key={chapter.chapterIndex}
                className={`bg-white border rounded-2xl overflow-hidden transition-all ${
                  chapter.status === 'extracting' 
                    ? 'border-amber-400 ring-2 ring-amber-400/10' 
                    : chapter.status === 'dod_failed'
                    ? 'border-rose-300 shadow-sm'
                    : chapter.status === 'pending_review'
                    ? 'border-indigo-400 ring-2 ring-indigo-400/15'
                    : 'border-slate-150 shadow-sm hover:shadow'
                }`}
              >
                {/* Chapter Row Header */}
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50/60 px-2 py-0.5 rounded-lg border border-indigo-100/70 shadow-sm">
                        Task #{chapter.chapterIndex}
                      </span>
                      <h5 className="font-bold text-slate-800 text-sm sm:text-base">
                        {chapter.title}
                      </h5>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-3">
                      <span>已提取实体: <strong className="text-slate-800">{chapter.nodeCount} 个</strong></span>
                      <span>•</span>
                      <span>当前重试: <strong className="text-slate-800">{chapter.retryCount} 次</strong></span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                    {getChapterStatusBadge(chapter.status)}

                    <button
                      onClick={() => toggleExpandLogs(chapter.chapterIndex)}
                      className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-50 border border-slate-200 rounded-xl transition-all"
                      title={isExpanded ? '折叠校验日志' : '展开校验日志'}
                    >
                      {isExpanded ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>

                    {/* Knowledge Confirmation / Curation trigger */}
                    {(chapter.status === 'pending_review' || chapter.status === 'dod_failed') && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setCuratingChapterIndex(curatingChapterIndex === chapter.chapterIndex ? null : chapter.chapterIndex)}
                          className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-xl text-xs transition-colors shadow-sm ${
                            curatingChapterIndex === chapter.chapterIndex
                              ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                          }`}
                          title="打开知识点审查与过滤面板，清洗译者、学术元数据或重复低频数据"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {curatingChapterIndex === chapter.chapterIndex ? '收起清洗面板' : '清洗并确认知识点'}
                        </button>

                        <button
                          onClick={() => onConfirmChapterKnowledge(chapter.chapterIndex, chapter.nodes || [], chapter.relations || [])}
                          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-extrabold px-3.5 py-1.5 rounded-xl text-xs transition-all shadow-md hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                          title="跳过人工清洗，直接一键确认并保存当前提取出的全部知识点，并自动启动后续章节提取"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          一键确认并继续
                        </button>
                      </div>
                    )}

                    {chapter.status !== 'completed' && !isProcessing && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => onRetryChapter(chapter.chapterIndex)}
                          className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold px-3 py-1.5 rounded-xl text-xs transition-colors shadow-sm"
                          title="使用AI引擎重新提取本章"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          一键重启提取
                        </button>
                        
                        <button
                          onClick={() => onForceCompleteChapter(chapter.chapterIndex)}
                          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-50 text-white font-semibold px-3 py-1.5 rounded-xl text-xs transition-colors shadow-sm"
                          title="强制确认此章节，保留现有节点并标记为已完成"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          强制通过
                        </button>

                        <button
                          onClick={() => onSkipChapter(chapter.chapterIndex)}
                          className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-3 py-1.5 rounded-xl text-xs border border-slate-300 transition-colors shadow-sm"
                          title="舍弃当前节点，并将本章标记为跳过/完成"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          跳过本章
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Inline Knowledge Curation Panel */}
                {curatingChapterIndex === chapter.chapterIndex && (
                  <div className="px-5 pb-5 border-t border-slate-100 bg-slate-50/20">
                    <KnowledgeCurationPanel
                      chapterIndex={chapter.chapterIndex}
                      chapterTitle={chapter.title}
                      initialNodes={chapter.nodes || []}
                      initialRelations={chapter.relations || []}
                      onConfirm={async (nodes, relations) => {
                        await onConfirmChapterKnowledge(chapter.chapterIndex, nodes, relations);
                        setCuratingChapterIndex(null);
                      }}
                      onCancel={() => setCuratingChapterIndex(null)}
                    />
                  </div>
                )}

                {/* Expanded Logs Block */}
                {isExpanded && (
                  <div className="bg-slate-950 border-t border-slate-900 p-5 font-mono text-[11px] leading-relaxed text-slate-300 space-y-1.5 max-h-[300px] overflow-y-auto">
                    <div className="text-slate-500 border-b border-slate-900 pb-1.5 mb-2.5 font-bold flex items-center justify-between">
                      <span>DOO (DEFINITION OF DONE) 校验诊断控制台</span>
                      <span className="text-[9px] bg-slate-900 text-slate-400 px-1.5 rounded">Console</span>
                    </div>
                    {chapter.logs.map((log, index) => {
                      let textColor = 'text-slate-300';
                      if (log.includes('[DoD通过]')) textColor = 'text-emerald-400 font-semibold';
                      else if (log.includes('[DoD未过]')) textColor = 'text-rose-400';
                      else if (log.includes('[⚠️ DoD未通过]')) textColor = 'text-amber-400';
                      else if (log.includes('[❌ 引擎异常]')) textColor = 'text-rose-500 font-bold';
                      else if (log.includes('[系统]')) textColor = 'text-indigo-400';
                      else if (log.includes('[人工清洗]')) textColor = 'text-emerald-300 font-medium';

                      return (
                        <div key={index} className={`whitespace-pre-wrap ${textColor}`}>
                          &gt; {log}
                        </div>
                      );
                    })}
                    {chapter.logs.length === 0 && (
                      <div className="text-slate-600 italic">等待开始执行，控制台暂无日志。</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
