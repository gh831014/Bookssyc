import React, { useState, useEffect } from 'react';
import { Trash2, Plus, Sparkles, Filter, CheckCircle2, AlertTriangle, AlertCircle, RefreshCw } from 'lucide-react';
import { KnowledgeNode, KnowledgeRelation } from '../types';

interface KnowledgeCurationPanelProps {
  chapterIndex: number;
  chapterTitle: string;
  initialNodes: KnowledgeNode[];
  initialRelations: KnowledgeRelation[];
  onConfirm: (nodes: KnowledgeNode[], relations: KnowledgeRelation[]) => Promise<void>;
  onCancel: () => void;
}

export default function KnowledgeCurationPanel({
  chapterIndex,
  chapterTitle,
  initialNodes,
  initialRelations,
  onConfirm,
  onCancel
}: KnowledgeCurationPanelProps) {
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [relations, setRelations] = useState<KnowledgeRelation[]>([]);
  const [activeTab, setActiveTab] = useState<'nodes' | 'relations'>('nodes');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // New node form state
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeType, setNewNodeType] = useState<KnowledgeNode['type']>('concept');
  const [newNodeDesc, setNewNodeDesc] = useState('');

  // New relation form state
  const [newRelSource, setNewRelSource] = useState('');
  const [newRelTarget, setNewRelTarget] = useState('');
  const [newRelType, setNewRelType] = useState<KnowledgeRelation['relationType']>('ASSOCIATED_WITH');
  const [newRelDesc, setNewRelDesc] = useState('');

  // Auto initialize on open
  useEffect(() => {
    // Deep copy to prevent mutations
    setNodes(JSON.parse(JSON.stringify(initialNodes || [])));
    setRelations(JSON.parse(JSON.stringify(initialRelations || [])));
  }, [initialNodes, initialRelations]);

  // Helper: check if a node is likely redundant (translators, publisher, acknowledgements, etc.)
  const isRedundantNode = (node: KnowledgeNode) => {
    const label = node.label.toLowerCase();
    const desc = node.description.toLowerCase();
    const keywords = [
      '译者', '翻译', '译作', '译注', '作者', '出版社', '图书公司', '致谢', 
      '插图', '前言', '序言', '编委会', '校对', '编辑', '审阅', '版权',
      'translator', 'author', 'publisher', 'acknowledgement'
    ];
    return keywords.some(keyword => label.includes(keyword) || desc.includes(keyword));
  };

  // Helper: check for duplicate labels
  const getDuplicateWarning = (node: KnowledgeNode) => {
    const dups = nodes.filter(n => n.id !== node.id && n.label.trim().toLowerCase() === node.label.trim().toLowerCase());
    return dups.length > 0 ? '检测到重名实体，图谱融合时将自动合并。' : '';
  };

  // Smart Filter function: one-click purge of redundancies and duplicates
  const handleSmartFilter = () => {
    // Filter out redundant nodes
    const filteredNodes = nodes.filter(node => !isRedundantNode(node));
    
    // De-duplicate exact labels (keep the first one)
    const uniqueNodes: KnowledgeNode[] = [];
    const seenLabels = new Set<string>();
    filteredNodes.forEach(node => {
      const normalized = node.label.trim().toLowerCase();
      if (!seenLabels.has(normalized)) {
        seenLabels.add(normalized);
        uniqueNodes.push(node);
      }
    });

    // Clean up relations where source or target nodes were deleted
    const validLabels = new Set(uniqueNodes.map(n => n.label));
    const cleanedRelations = relations.filter(rel => 
      validLabels.has(rel.source) && validLabels.has(rel.target)
    );

    const purgedNodeCount = nodes.length - uniqueNodes.length;
    const purgedRelCount = relations.length - cleanedRelations.length;

    setNodes(uniqueNodes);
    setRelations(cleanedRelations);

    alert(`[清洗完成] 智能算法已自动过滤：\n• 冗余或无关属性节点: ${purgedNodeCount} 个\n• 断键/悬空关联关系: ${purgedRelCount} 条`);
  };

  // Node actions
  const handleUpdateNode = (id: string, field: keyof KnowledgeNode, value: any) => {
    setNodes(prev => prev.map(n => {
      if (n.id === id) {
        // If updating label, we also need to update relations referencing it
        if (field === 'label') {
          const oldLabel = n.label;
          setRelations(rels => rels.map(r => ({
            ...r,
            source: r.source === oldLabel ? value : r.source,
            target: r.target === oldLabel ? value : r.target
          })));
        }
        return { ...n, [field]: value };
      }
      return n;
    }));
  };

  const handleDeleteNode = (id: string, label: string) => {
    setNodes(prev => prev.filter(n => n.id !== id));
    // Also delete any relations referencing this node label
    setRelations(prev => prev.filter(r => r.source !== label && r.target !== label));
  };

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeLabel.trim()) return;

    const newNode: KnowledgeNode = {
      id: `node-manual-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      label: newNodeLabel.trim(),
      type: newNodeType,
      description: newNodeDesc.trim() || '人工添加的知识节点',
      chapterIndex
    };

    setNodes(prev => [...prev, newNode]);
    setNewNodeLabel('');
    setNewNodeDesc('');
    
    // Switch to nodes tab if not already there
    setActiveTab('nodes');
  };

  // Relation actions
  const handleUpdateRelation = (id: string, field: keyof KnowledgeRelation, value: any) => {
    setRelations(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const handleDeleteRelation = (id: string) => {
    setRelations(prev => prev.filter(r => r.id !== id));
  };

  const handleAddRelation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRelSource || !newRelTarget) return;

    const newRel: KnowledgeRelation = {
      id: `rel-manual-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      source: newRelSource,
      target: newRelTarget,
      relationType: newRelType,
      description: newRelDesc.trim() || '关联定义',
      chapterIndex
    };

    setRelations(prev => [...prev, newRel]);
    setNewRelSource('');
    setNewRelTarget('');
    setNewRelDesc('');
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await onConfirm(nodes, relations);
    } catch (err) {
      console.error(err);
      alert('保存失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered nodes for search
  const filteredNodes = nodes.filter(n => 
    n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-white border-2 border-indigo-200 rounded-3xl p-6 shadow-xl animate-none my-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-slate-100 pb-4 gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="bg-indigo-600 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wider">
              第 {chapterIndex} 章 提取就绪
            </span>
            <h4 className="text-base font-extrabold text-slate-800 tracking-tight">
              知识点人工审查与对齐清洗
            </h4>
          </div>
          <p className="text-xs text-slate-500">
            书籍标题：<strong>{chapterTitle}</strong> • 请对提取的实体进行过滤，剔除冗余翻译作者、低关联度广告或书籍前言元数据。
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-stretch md:self-auto">
          <button
            onClick={handleSmartFilter}
            className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs rounded-xl border border-emerald-200 transition-colors shadow-sm"
            title="一键清洗学术译者、重复和无关的出版元数据"
          >
            <Sparkles className="h-3.5 w-3.5" />
            一键智能清洗
          </button>
          
          <button
            onClick={onCancel}
            className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold text-xs rounded-xl border border-slate-200 transition-colors"
          >
            取消
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-2 rounded-2xl border border-slate-150">
        <div className="flex gap-1">
          <button
            onClick={() => setActiveTab('nodes')}
            className={`flex items-center gap-2 px-4 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'nodes'
                ? 'bg-white text-indigo-700 shadow border border-indigo-100'
                : 'text-slate-600 border border-transparent hover:text-slate-800'
            }`}
          >
            实体与概念列表 ({nodes.length})
          </button>
          <button
            onClick={() => setActiveTab('relations')}
            className={`flex items-center gap-2 px-4 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'relations'
                ? 'bg-white text-indigo-700 shadow border border-indigo-100'
                : 'text-slate-600 border border-transparent hover:text-slate-800'
            }`}
          >
            关系链接网络 ({relations.length})
          </button>
        </div>

        {activeTab === 'nodes' && (
          <div className="relative">
            <input
              type="text"
              placeholder="搜索实体/定义..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full sm:w-56 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500 shadow-sm"
            />
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left/Middle: Current Lists */}
        <div className="lg:col-span-2 space-y-4 max-h-[500px] overflow-y-auto pr-1">
          {activeTab === 'nodes' ? (
            filteredNodes.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-slate-150 rounded-2xl text-slate-400 text-xs">
                没有找到匹配的知识点实体。
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNodes.map(node => {
                  const isRedundant = isRedundantNode(node);
                  const dupWarning = getDuplicateWarning(node);
                  
                  return (
                    <div
                      key={node.id}
                      className={`p-4 border rounded-2xl transition-all shadow-sm flex flex-col gap-3 relative ${
                        isRedundant
                          ? 'bg-rose-50/40 border-rose-200 hover:border-rose-300'
                          : dupWarning
                          ? 'bg-amber-50/30 border-amber-200 hover:border-amber-300'
                          : 'bg-white border-slate-150 hover:border-indigo-200'
                      }`}
                    >
                      {/* Redundancy / Duplicate Warning Badges */}
                      {isRedundant && (
                        <div className="flex items-center gap-1.5 text-rose-700 bg-rose-100/60 px-3 py-1 rounded-lg text-[10px] font-bold self-start border border-rose-200">
                          <AlertTriangle className="h-3 w-3" />
                          <span>怀疑为低关联度/翻译出版冗余数据，建议删除</span>
                        </div>
                      )}
                      {dupWarning && !isRedundant && (
                        <div className="flex items-center gap-1.5 text-amber-700 bg-amber-100/60 px-3 py-1 rounded-lg text-[10px] font-bold self-start border border-amber-200">
                          <AlertCircle className="h-3 w-3" />
                          <span>{dupWarning}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[10px] font-extrabold text-slate-400 block">实体名称 (Label)</label>
                          <input
                            type="text"
                            value={node.label}
                            onChange={e => handleUpdateNode(node.id, 'label', e.target.value)}
                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white focus:border-indigo-500 outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[10px] font-extrabold text-slate-400 block">节点类型 (Type)</label>
                          <select
                            value={node.type}
                            onChange={e => handleUpdateNode(node.id, 'type', e.target.value)}
                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                          >
                            <option value="concept">核心概念 / 理论定义 (Concept)</option>
                            <option value="person">历史人物 / 译者作者 (Person)</option>
                            <option value="event">历史事件 / 核心脉络 (Event)</option>
                            <option value="formula">数学公式 / 逻辑定理 (Formula)</option>
                            <option value="fact">确凿事实 / 数据结论 (Fact)</option>
                            <option value="other">其他范畴 (Other)</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-slate-400 block">含义定义 / 事实细节阐释 (Description)</label>
                        <textarea
                          rows={2}
                          value={node.description}
                          onChange={e => handleUpdateNode(node.id, 'description', e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed resize-none"
                        />
                      </div>

                      <button
                        onClick={() => handleDeleteNode(node.id, node.label)}
                        className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                        title="删除该实体"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            relations.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-slate-150 rounded-2xl text-slate-400 text-xs">
                没有找到任何关联链接。
              </div>
            ) : (
              <div className="space-y-3">
                {relations.map(rel => (
                  <div
                    key={rel.id}
                    className="p-4 bg-white border border-slate-150 rounded-2xl hover:border-indigo-200 transition-all shadow-sm flex flex-col gap-3 relative"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-slate-400 block">起点实体 (Source)</label>
                        <select
                          value={rel.source}
                          onChange={e => handleUpdateRelation(rel.id, 'source', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white outline-none"
                        >
                          <option value="">-- 选择起点 --</option>
                          {nodes.map(n => (
                            <option key={n.id} value={n.label}>{n.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-slate-400 block">关系类型 (Type)</label>
                        <select
                          value={rel.relationType}
                          onChange={e => handleUpdateRelation(rel.id, 'relationType', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white outline-none"
                        >
                          <option value="CAUSES">CAUSES (因果导向)</option>
                          <option value="DEPENDS_ON">DEPENDS_ON (物理依赖)</option>
                          <option value="MUTEX">MUTEX (矛盾排斥)</option>
                          <option value="INSTANCE_OF">INSTANCE_OF (派生实体)</option>
                          <option value="DERIVES">DERIVES (推演引申)</option>
                          <option value="ASSOCIATED_WITH">ASSOCIATED_WITH (弱关联)</option>
                          <option value="PART_OF">PART_OF (整体组成)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-slate-400 block">终点实体 (Target)</label>
                        <select
                          value={rel.target}
                          onChange={e => handleUpdateRelation(rel.id, 'target', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white outline-none"
                        >
                          <option value="">-- 选择终点 --</option>
                          {nodes.map(n => (
                            <option key={n.id} value={n.label}>{n.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1 pr-8">
                      <label className="text-[10px] font-extrabold text-slate-400 block">关联指向描述 (Description)</label>
                      <input
                        type="text"
                        value={rel.description}
                        onChange={e => handleUpdateRelation(rel.id, 'description', e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white outline-none"
                      />
                    </div>

                    <button
                      onClick={() => handleDeleteRelation(rel.id)}
                      className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                      title="删除该链接"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )
          )}
        </div>

        {/* Right: Manual Creation Side Panel */}
        <div className="space-y-4">
          {/* Create Node Box */}
          <form onSubmit={handleAddNode} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3.5">
            <h5 className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <Plus className="h-4 w-4 text-indigo-600" />
              人工补录知识实体
            </h5>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">实体名称</label>
              <input
                type="text"
                placeholder="例如: 重力加速度"
                value={newNodeLabel}
                onChange={e => setNewNodeLabel(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">节点范畴类别</label>
              <select
                value={newNodeType}
                onChange={e => setNewNodeType(e.target.value as any)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
              >
                <option value="concept">核心概念 / 理论定义</option>
                <option value="person">历史人物 / 译者作者</option>
                <option value="event">历史事件 / 核心脉络</option>
                <option value="formula">数学公式 / 逻辑定理</option>
                <option value="fact">确凿事实 / 数据结论</option>
                <option value="other">其他范畴</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">实体释义描述</label>
              <textarea
                rows={2}
                placeholder="该概念的具体学术理论、定义或者在文中的阐述内容..."
                value={newNodeDesc}
                onChange={e => setNewNodeDesc(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={!newNodeLabel.trim()}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-all shadow-sm"
            >
              录入到实体列表
            </button>
          </form>

          {/* Create Relation Box */}
          <form onSubmit={handleAddRelation} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3.5">
            <h5 className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <Plus className="h-4 w-4 text-indigo-600" />
              人工补录节点链接关系
            </h5>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">起点实体</label>
              <select
                value={newRelSource}
                onChange={e => setNewRelSource(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none"
              >
                <option value="">-- 选择起点 --</option>
                {nodes.map(n => (
                  <option key={n.id} value={n.label}>{n.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">连接指向关系</label>
              <select
                value={newRelType}
                onChange={e => setNewRelType(e.target.value as any)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none"
              >
                <option value="CAUSES">CAUSES (因果导向)</option>
                <option value="DEPENDS_ON">DEPENDS_ON (物理依赖)</option>
                <option value="MUTEX">MUTEX (矛盾排斥)</option>
                <option value="INSTANCE_OF">INSTANCE_OF (派生实体)</option>
                <option value="DERIVES">DERIVES (推演引申)</option>
                <option value="ASSOCIATED_WITH">ASSOCIATED_WITH (弱关联)</option>
                <option value="PART_OF">PART_OF (整体组成)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">终点实体</label>
              <select
                value={newRelTarget}
                onChange={e => setNewRelTarget(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none"
              >
                <option value="">-- 选择终点 --</option>
                {nodes.map(n => (
                  <option key={n.id} value={n.label}>{n.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500">关系备注</label>
              <input
                type="text"
                placeholder="例如: 直接决定了、构成了..."
                value={newRelDesc}
                onChange={e => setNewRelDesc(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={!newRelSource || !newRelTarget}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-all shadow-sm"
            >
              录入到关系列表
            </button>
          </form>
        </div>
      </div>

      {/* Footer Confirm */}
      <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <AlertCircle className="h-4 w-4 text-indigo-500" />
          <span>确认后数据将自动融合入当前数据库，并自动触发启动下一个章节的AI解析。</span>
        </div>

        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white font-extrabold px-6 py-3 rounded-2xl shadow-md transition-colors text-xs sm:text-sm whitespace-nowrap"
        >
          {submitting ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              正在保存并对齐...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              确认并继续提取后续章节
            </>
          )}
        </button>
      </div>
    </div>
  );
}
