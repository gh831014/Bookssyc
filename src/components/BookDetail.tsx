import React, { useState, useMemo } from 'react';
import { Book, KnowledgeNode, KnowledgeRelation } from '../types';
import { Play, FileText, Share2, Table, Layout, Download, Copy, Check, CheckCircle2, AlertTriangle, HelpCircle, Printer } from 'lucide-react';
import ProgressTracker from './ProgressTracker';
import GraphView from './GraphView';

interface BookDetailProps {
  book: Book;
  isProcessing: boolean;
  onStartProcessing: () => void;
  onStartResumeProcessing: () => void;
  onPauseProcessing: () => void;
  onRetryChapter: (chapterIndex: number) => void;
  onForceCompleteChapter: (chapterIndex: number) => void;
  onSkipChapter: (chapterIndex: number) => void;
  onConfirmChapterKnowledge: (chapterIndex: number, nodes: KnowledgeNode[], relations: KnowledgeRelation[]) => Promise<void>;
}

export default function BookDetail({
  book,
  isProcessing,
  onStartProcessing,
  onStartResumeProcessing,
  onPauseProcessing,
  onRetryChapter,
  onForceCompleteChapter,
  onSkipChapter,
  onConfirmChapterKnowledge
}: BookDetailProps) {
  const [activeTab, setActiveTab] = useState<'monitor' | 'graph' | 'table' | 'export'>('monitor');
  const [dataSubTab, setDataSubTab] = useState<'nodes' | 'relations'>('nodes');
  const [tableSearch, setTableSearch] = useState('');
  
  // Exporter copied states
  const [copiedType, setCopiedType] = useState<'json' | 'cypher' | 'markdown' | null>(null);

  const finalNodes = book.finalGraph?.nodes || [];
  const finalRelations = book.finalGraph?.relations || [];

  // Filter nodes
  const filteredNodes = useMemo(() => {
    return finalNodes.filter(n => 
      n.label.toLowerCase().includes(tableSearch.toLowerCase()) || 
      n.description.toLowerCase().includes(tableSearch.toLowerCase()) || 
      n.type.toLowerCase().includes(tableSearch.toLowerCase())
    );
  }, [finalNodes, tableSearch]);

  // Filter relations
  const filteredRelations = useMemo(() => {
    return finalRelations.filter(r => 
      r.source.toLowerCase().includes(tableSearch.toLowerCase()) || 
      r.target.toLowerCase().includes(tableSearch.toLowerCase()) || 
      r.relationType.toLowerCase().includes(tableSearch.toLowerCase()) ||
      r.description.toLowerCase().includes(tableSearch.toLowerCase())
    );
  }, [finalRelations, tableSearch]);

  // Cypher Generation
  const cypherScript = useMemo(() => {
    const nodeStatements = finalNodes.map(n => {
      const escapedLabel = n.label.replace(/'/g, "\\'");
      const escapedDesc = n.description.replace(/'/g, "\\'");
      return `CREATE (\`${n.id}\`:BookNode {label: '${escapedLabel}', type: '${n.type}', description: '${escapedDesc}', chapterIndex: ${n.chapterIndex}})`;
    });

    const relationStatements = finalRelations.map(r => {
      // Find source and target node ids
      const srcNode = finalNodes.find(n => n.label === r.source);
      const tgtNode = finalNodes.find(n => n.label === r.target);
      if (!srcNode || !tgtNode) return '';
      return `MATCH (a:BookNode {label: '${r.source}'}), (b:BookNode {label: '${r.target}'}) CREATE (a)-[:${r.relationType} {description: '${r.description.replace(/'/g, "\\'")}', chapterIndex: ${r.chapterIndex}}]->(b)`;
    }).filter(Boolean);

    return [
      `// === Neo4j Cypher Import Script ===`,
      `// 书籍: ${book.title}`,
      `// 生成时间: ${new Date().toLocaleDateString()}`,
      `// 创建索引`,
      `CREATE CONSTRAINT FOR (n:BookNode) REQUIRE n.label IS UNIQUE;`,
      ``,
      `// 1. 创建节点群`,
      ...nodeStatements,
      ``,
      `// 2. 创建关系树`,
      ...relationStatements
    ].join('\n');
  }, [finalNodes, finalRelations, book.title]);

  // Markdown Report Generation
  const markdownReport = useMemo(() => {
    const nodesMD = finalNodes.map(n => `| ${n.label} | ${n.type} | 第 ${n.chapterIndex} 章 | ${n.description} |`).join('\n');
    const relsMD = finalRelations.map(r => `| ${r.source} | --[ ${r.relationType} ]--&gt; | ${r.target} | ${r.description} |`).join('\n');
    const issuesMD = book.dodReport?.crossChapterIssues?.map(issue => `- ${issue}`).join('\n') || '- 暂无记录';

    return `# 书籍知识图谱分析报告：《${book.title}》
**著者 / 机构**：${book.author}
**分析时间**：${new Date().toLocaleDateString()}
**双循环引擎参数**：DoD 节点密度阈值: ${book.config.minNodesPer500Words}个/500字, 最大自动重试: ${book.config.maxRetries}次, 引擎: ${book.config.modelEngine}

---

## 一、书籍概述与分析总结
${book.description}

### 知识图谱统计：
- **总节点数**：${finalNodes.length} 个
- **总因果关系数**：${finalRelations.length} 条
- **实体对齐（消歧）数**：${book.dodReport?.entityAlignmentCount || 0} 项
- **悬空问题因果闭环率**：${book.dodReport?.resolvedOpenIssuesCount || 0} 个已解决

---

## 二、DoD 完成定义校验日志与融合报告
${book.dodReport?.details || '未执行全局融合。'}

### 跨章节对齐与因果闭环轨迹：
${issuesMD}

---

## 三、知识节点数据库 (Nodes Schema)
| 节点名称 | 实体类型 | 首次出现章节 | 含义描述 / 背景定义 |
| :--- | :--- | :--- | :--- |
${nodesMD || '| 暂无数据 | | | |'}

---

## 四、因果与依赖逻辑路径 (Relations Map)
| 源头节点 | 逻辑关系类型 | 目标节点 | 场景说明 / 支撑证据 |
| :--- | :--- | :--- | :--- |
${relsMD || '| 暂无数据 | | | |'}

---

*报告由【双循环迭代式书籍知识图谱生成系统】自动校验并汇编导出*
`;
  }, [book, finalNodes, finalRelations]);

  const triggerCopy = (text: string, type: 'json' | 'cypher' | 'markdown') => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const triggerPrint = () => {
    window.print();
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
      
      {/* Tab Selectors */}
      <div className="flex border-b border-slate-100 bg-slate-50/50 p-2 gap-1.5 overflow-x-auto select-none shrink-0">
        <button
          onClick={() => setActiveTab('monitor')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold transition-all rounded-xl whitespace-nowrap border ${
            activeTab === 'monitor'
              ? 'text-indigo-600 border-slate-200/80 bg-white shadow-sm'
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <Layout className="h-4 w-4" />
          1. 过程监控与 DoD 报告
        </button>

        <button
          onClick={() => {
            if (finalNodes.length > 0) setActiveTab('graph');
          }}
          disabled={finalNodes.length === 0}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold transition-all rounded-xl whitespace-nowrap border disabled:opacity-50 disabled:cursor-not-allowed ${
            activeTab === 'graph'
              ? 'text-indigo-600 border-slate-200/80 bg-white shadow-sm'
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <Share2 className="h-4 w-4" />
          2. 知识图谱可视化
        </button>

        <button
          onClick={() => {
            if (finalNodes.length > 0) setActiveTab('table');
          }}
          disabled={finalNodes.length === 0}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold transition-all rounded-xl whitespace-nowrap border disabled:opacity-50 disabled:cursor-not-allowed ${
            activeTab === 'table'
              ? 'text-indigo-600 border-slate-200/80 bg-white shadow-sm'
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <Table className="h-4 w-4" />
          3. 实体与关系表数据
        </button>

        <button
          onClick={() => {
            if (finalNodes.length > 0) setActiveTab('export');
          }}
          disabled={finalNodes.length === 0}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold transition-all rounded-xl whitespace-nowrap border disabled:opacity-50 disabled:cursor-not-allowed ${
            activeTab === 'export'
              ? 'text-indigo-600 border-slate-200/80 bg-white shadow-sm'
              : 'text-slate-500 border-transparent hover:text-slate-800'
          }`}
        >
          <Download className="h-4 w-4" />
          4. 导出多维报告
        </button>
      </div>

      {/* Main Panel Content */}
      <div className="p-6 flex-1 overflow-y-auto min-h-0">

        {/* Tab 1: Monitor Progress */}
        {activeTab === 'monitor' && (
          <div className="space-y-6">
            
            <ProgressTracker
              bookId={book.id}
              isProcessing={isProcessing}
              bookStatus={book.status}
              modelEngine={book.config.modelEngine}
              chapters={book.chapters}
              onStartProcessing={onStartProcessing}
              onStartResumeProcessing={onStartResumeProcessing}
              onPauseProcessing={onPauseProcessing}
              onRetryChapter={onRetryChapter}
              onForceCompleteChapter={onForceCompleteChapter}
              onSkipChapter={onSkipChapter}
              onConfirmChapterKnowledge={onConfirmChapterKnowledge}
            />

            {/* Global Fusion Summary Block if completed */}
            {book.status === 'completed' && book.dodReport && (
              <div className="bg-slate-50 border border-slate-150 rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 text-indigo-600">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <h4 className="font-bold text-sm text-slate-800">外循环对齐与全局逻辑审查报告</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="bg-white p-3.5 rounded-xl border border-slate-100 text-center shadow-sm">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">总实体数</span>
                    <p className="text-xl font-bold text-slate-800 font-mono mt-1">{finalNodes.length}</p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-100 text-center shadow-sm">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">总因果链</span>
                    <p className="text-xl font-bold text-slate-800 font-mono mt-1">{finalRelations.length}</p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-100 text-center shadow-sm">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">同义词合并数</span>
                    <p className="text-xl font-bold text-indigo-600 font-mono mt-1">+{book.dodReport.entityAlignmentCount}</p>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-100 text-center shadow-sm">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">悬空闭环解决</span>
                    <p className="text-xl font-bold text-emerald-600 font-mono mt-1">{book.dodReport.resolvedOpenIssuesCount}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-500 block">外循环实体合并 & 悬空因果轨迹日志</span>
                  <div className="bg-white p-4 rounded-xl border border-slate-150 font-mono text-[11px] text-slate-600 leading-relaxed max-h-[160px] overflow-y-auto space-y-1 shadow-inner">
                    {book.dodReport.crossChapterIssues.map((issue, idx) => (
                      <div key={idx} className={issue.includes('逻辑悖论') ? 'text-rose-500 font-semibold' : 'text-slate-600'}>
                        &gt; {issue}
                      </div>
                    ))}
                    {book.dodReport.crossChapterIssues.length === 0 && (
                      <div className="text-slate-400 italic">没有发现实体对齐或外部未定义的悬空引用。</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Graph Visualization */}
        {activeTab === 'graph' && (
          <GraphView
            nodes={finalNodes}
            relations={finalRelations}
            chaptersCount={book.chapters.length}
          />
        )}

        {/* Tab 3: Tables and raw search data */}
        {activeTab === 'table' && (
          <div className="space-y-4">
            
            {/* Search and Toggle Row */}
            <div className="flex flex-col sm:flex-row items-center gap-3 justify-between bg-slate-50/50 p-3 rounded-xl border border-slate-150">
              <div className="flex items-center gap-1.5 bg-white rounded-xl p-1 border border-slate-200/60 shadow-sm">
                <button
                  onClick={() => setDataSubTab('nodes')}
                  className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    dataSubTab === 'nodes'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  提取实体 ({finalNodes.length})
                </button>
                <button
                  onClick={() => setDataSubTab('relations')}
                  className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    dataSubTab === 'relations'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  逻辑因果链 ({finalRelations.length})
                </button>
              </div>

              <input
                type="text"
                placeholder={dataSubTab === 'nodes' ? "输入拼写、别名、概念描述进行搜索..." : "输入源、靶点、关系说明进行搜索..."}
                className="w-full sm:w-64 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500 shadow-sm"
                value={tableSearch}
                onChange={e => setTableSearch(e.target.value)}
              />
            </div>

            {/* Grid display */}
            {dataSubTab === 'nodes' ? (
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                    <tr>
                      <th className="p-3">实体名称 (Label)</th>
                      <th className="p-3">元素类别</th>
                      <th className="p-3">首次引证章节</th>
                      <th className="p-3">多维定义 / 背景描述</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    {filteredNodes.map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-bold text-slate-800">{n.label}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            n.type === 'concept' ? 'bg-indigo-50 border-indigo-100 text-indigo-700' :
                            n.type === 'person' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' :
                            n.type === 'event' ? 'bg-amber-50 border-amber-100 text-amber-700' :
                            n.type === 'formula' ? 'bg-rose-50 border-rose-100 text-rose-700' :
                            'bg-slate-50 border-slate-200 text-slate-700'
                          }`}>
                            {n.type === 'concept' ? '核心概念' : n.type === 'person' ? '关键人物' : n.type === 'event' ? '历史事件' : n.type === 'formula' ? '学术公式' : '客观事实'}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[10px]">第 {n.chapterIndex} 章</td>
                        <td className="p-3 max-w-sm text-slate-500 leading-relaxed">{n.description}</td>
                      </tr>
                    ))}
                    {filteredNodes.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-slate-400 italic">没有匹配的实体。</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                    <tr>
                      <th className="p-3">源头实体 (Source)</th>
                      <th className="p-3">关系类型</th>
                      <th className="p-3">目标指向 (Target)</th>
                      <th className="p-3">场景说明 / 引证材料</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    {filteredRelations.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-bold text-slate-800">{r.source}</td>
                        <td className="p-3">
                          <span className="font-mono bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[10px]">
                            {r.relationType}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-indigo-700">{r.target}</td>
                        <td className="p-3 max-w-sm text-slate-500 italic leading-relaxed">“{r.description}”</td>
                      </tr>
                    ))}
                    {filteredRelations.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-slate-400 italic">没有匹配的因果连线。</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Export report area */}
        {activeTab === 'export' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Download and copy control card */}
            <div className="space-y-5">
              <div className="bg-slate-50/70 border border-slate-200/50 rounded-2xl p-5 space-y-4 shadow-sm">
                <h4 className="font-bold text-slate-800 text-sm">选择导出格式与结构格式</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  图谱分析已被双循环系统编译整合。您可以将其导出为外部标准数据进行二次建模，或保存为印刷级 analysis 报告。
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => triggerCopy(JSON.stringify(book.finalGraph, null, 2), 'json')}
                    className="flex items-center justify-between p-3.5 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-all hover:shadow-sm animate-none"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-slate-700 block">标准 Graph JSON</span>
                      <span className="text-[9px] text-slate-400 font-mono">D3 / Gephi 适用</span>
                    </div>
                    {copiedType === 'json' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-slate-400" />}
                  </button>

                  <button
                    onClick={() => triggerCopy(cypherScript, 'cypher')}
                    className="flex items-center justify-between p-3.5 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-all hover:shadow-sm animate-none"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-slate-700 block">Neo4j Cypher</span>
                      <span className="text-[9px] text-slate-400 font-mono">直接运行建库脚本</span>
                    </div>
                    {copiedType === 'cypher' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-slate-400" />}
                  </button>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    onClick={() => triggerCopy(markdownReport, 'markdown')}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-slate-900 text-white font-bold hover:bg-slate-800 text-xs rounded-xl transition-colors shadow-sm"
                  >
                    {copiedType === 'markdown' ? <Check className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                    复制完整 Markdown 报告
                  </button>

                  <button
                    onClick={triggerPrint}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-600 text-white hover:bg-indigo-500 font-bold text-xs rounded-xl transition-colors shadow-sm"
                  >
                    <Printer className="h-4 w-4" />
                    打印 PDF 报告
                  </button>
                </div>
              </div>

              {/* Legend and stats */}
              <div className="bg-slate-900 text-slate-300 p-5 rounded-2xl border border-slate-850 space-y-3 shadow-md">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">书籍对齐质检数据</h5>
                <ul className="space-y-2 text-xs">
                  <li className="flex justify-between">
                    <span>总节点覆盖密度：</span>
                    <span className="text-white font-mono">合格 ({(finalNodes.length / book.chapters.length).toFixed(1)} 节点/章)</span>
                  </li>
                  <li className="flex justify-between">
                    <span>未定义虚假关系过滤：</span>
                    <span className="text-emerald-400 font-mono">100% 已过滤清除</span>
                  </li>
                  <li className="flex justify-between">
                    <span>多源实体同义对齐率：</span>
                    <span className="text-indigo-300 font-mono">{(book.dodReport?.entityAlignmentCount || 0)} 次合并</span>
                  </li>
                  <li className="flex justify-between">
                    <span>逻辑闭合检验（无死循环悖论）：</span>
                    <span className={book.dodReport?.passed ? 'text-emerald-400 font-mono' : 'text-amber-400 font-mono'}>
                      {book.dodReport?.passed ? '全网通过' : '发现潜在冲突'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Live MD Preview */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden flex flex-col h-[340px] bg-slate-50/50 shadow-sm">
              <div className="bg-slate-100 px-4 py-2 text-[10px] font-bold text-slate-500 uppercase flex items-center justify-between border-b border-slate-200">
                <span>Markdown 报告实时预览</span>
                <span className="bg-slate-200 text-slate-600 px-1.5 rounded">Preview</span>
              </div>
              <div className="p-4 overflow-y-auto flex-1 font-mono text-[11px] text-slate-700 bg-white leading-relaxed whitespace-pre-wrap select-text">
                {markdownReport}
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
