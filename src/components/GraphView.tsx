import React, { useState, useMemo, useRef, useEffect } from 'react';
import { KnowledgeNode, KnowledgeRelation } from '../types';
import { Search, Info, Filter, ZoomIn, ZoomOut, RotateCcw, Share2 } from 'lucide-react';

interface GraphViewProps {
  nodes: KnowledgeNode[];
  relations: KnowledgeRelation[];
  chaptersCount: number;
}

export default function GraphView({ nodes, relations, chaptersCount }: GraphViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [selectedRelationFilter, setSelectedRelationFilter] = useState<string>('all');
  
  // Transform nodes with calculated SVG positions (Chronological Layered Layout)
  const width = 1000;
  const height = 600;
  
  // Pan and Zoom states
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);

  // Layout calculations
  const laidOutNodes = useMemo(() => {
    if (nodes.length === 0) return [];
    
    // Group nodes by chapter
    const chapterGroups: Record<number, KnowledgeNode[]> = {};
    for (let c = 1; c <= chaptersCount; c++) {
      chapterGroups[c] = [];
    }
    
    nodes.forEach(node => {
      const ch = node.chapterIndex || 1;
      if (!chapterGroups[ch]) {
        chapterGroups[ch] = [];
      }
      chapterGroups[ch].push(node);
    });

    const result: (KnowledgeNode & { x: number; y: number })[] = [];
    const activeChapters = Object.keys(chapterGroups).map(Number).sort((a, b) => a - b);
    const colWidth = width / (activeChapters.length + 1);

    activeChapters.forEach((ch, colIdx) => {
      const chNodes = chapterGroups[ch];
      const count = chNodes.length;
      const x = colWidth * (colIdx + 1);
      
      chNodes.forEach((node, rowIdx) => {
        // Distribute vertically with alternating offsets to avoid overlapping
        const yGap = height / (count + 1);
        const y = yGap * (rowIdx + 1) + (rowIdx % 2 === 0 ? 15 : -15);
        result.push({
          ...node,
          x,
          y
        });
      });
    });

    return result;
  }, [nodes, chaptersCount]);

  const nodesMap = useMemo(() => {
    const map = new Map<string, typeof laidOutNodes[0]>();
    laidOutNodes.forEach(n => map.set(n.label, n));
    return map;
  }, [laidOutNodes]);

  // Filtered nodes
  const filteredNodes = useMemo(() => {
    return laidOutNodes.filter(node => {
      const matchesSearch = node.label.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            node.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = selectedTypeFilter === 'all' || node.type === selectedTypeFilter;
      return matchesSearch && matchesType;
    });
  }, [laidOutNodes, searchQuery, selectedTypeFilter]);

  const filteredNodeLabels = useMemo(() => new Set(filteredNodes.map(n => n.label)), [filteredNodes]);

  // Filtered relations
  const filteredRelations = useMemo(() => {
    return relations.filter(rel => {
      // Must connect active filtered nodes
      const sourceNode = nodesMap.get(rel.source);
      const targetNode = nodesMap.get(rel.target);
      if (!sourceNode || !targetNode) return false;
      if (!filteredNodeLabels.has(rel.source) || !filteredNodeLabels.has(rel.target)) return false;
      
      const matchesRelationType = selectedRelationFilter === 'all' || rel.relationType === selectedRelationFilter;
      return matchesRelationType;
    });
  }, [relations, nodesMap, filteredNodeLabels, selectedRelationFilter]);

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    return nodes.find(n => n.id === selectedNodeId) || null;
  }, [selectedNodeId, nodes]);

  // Handle Dragging / Panning
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    isDragging.current = true;
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    setPan({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y
    });
  };

  const handleMouseUpOrLeave = () => {
    isDragging.current = false;
  };

  const handleZoom = (factor: number) => {
    setZoom(prev => Math.min(3, Math.max(0.4, prev * factor)));
  };

  const resetViewport = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setSelectedNodeId(null);
  };

  const getNodeColor = (type: string, isSelected: boolean) => {
    const opacity = isSelected ? '100' : '90';
    switch (type) {
      case 'concept': return `fill-indigo-500 stroke-indigo-600`;
      case 'person': return `fill-emerald-500 stroke-emerald-600`;
      case 'event': return `fill-amber-500 stroke-amber-600`;
      case 'formula': return `fill-rose-500 stroke-rose-600`;
      case 'fact': return `fill-cyan-500 stroke-cyan-600`;
      default: return `fill-slate-500 stroke-slate-600`;
    }
  };

  const getNodeBadgeClass = (type: string) => {
    switch (type) {
      case 'concept': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'person': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'event': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'formula': return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'fact': return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getNodeTypeName = (type: string) => {
    switch (type) {
      case 'concept': return '核心概念';
      case 'person': return '关键人物';
      case 'event': return '历史事件';
      case 'formula': return '学术公式';
      case 'fact': return '客观事实';
      default: return '其它要素';
    }
  };

  const getRelationTypeName = (type: string) => {
    switch (type) {
      case 'CAUSES': return '因果导致 (CAUSES)';
      case 'DEPENDS_ON': return '逻辑依赖 (DEPENDS_ON)';
      case 'MUTEX': return '互斥对立 (MUTEX)';
      case 'INSTANCE_OF': return '具体实例 (INSTANCE_OF)';
      case 'DERIVES': return '延伸派生 (DERIVES)';
      case 'ASSOCIATED_WITH': return '相关关联 (ASSOCIATED_WITH)';
      case 'PART_OF': return '整体组成 (PART_OF)';
      default: return type;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[650px] bg-slate-50 rounded-xl overflow-hidden border border-slate-200">
      
      {/* Visual Canvas (Col 3/4) */}
      <div className="lg:col-span-3 relative bg-white h-full flex flex-col select-none">
        
        {/* Top Control Bar */}
        <div className="absolute top-4 left-4 right-4 z-10 flex flex-wrap gap-2 pointer-events-none">
          <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md p-1.5 rounded-lg shadow-sm border border-slate-200 pointer-events-auto">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="搜索实体..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-md outline-none w-44 transition-all"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md outline-none focus:border-indigo-500"
              value={selectedTypeFilter}
              onChange={e => setSelectedTypeFilter(e.target.value)}
            >
              <option value="all">所有类型</option>
              <option value="concept">核心概念</option>
              <option value="person">关键人物</option>
              <option value="event">历史事件</option>
              <option value="formula">学术公式</option>
              <option value="fact">客观事实</option>
            </select>

            <select
              className="px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md outline-none focus:border-indigo-500"
              value={selectedRelationFilter}
              onChange={e => setSelectedRelationFilter(e.target.value)}
            >
              <option value="all">所有关系</option>
              <option value="CAUSES">因果导致</option>
              <option value="DEPENDS_ON">逻辑依赖</option>
              <option value="MUTEX">冲突互斥</option>
              <option value="INSTANCE_OF">具体实例</option>
              <option value="DERIVES">延伸派生</option>
              <option value="PART_OF">整体组成</option>
            </select>
          </div>

          <div className="ml-auto flex items-center gap-1 bg-white/95 backdrop-blur-md p-1 rounded-lg shadow-sm border border-slate-200 pointer-events-auto">
            <button
              onClick={() => handleZoom(1.15)}
              className="p-1.5 hover:bg-slate-100 rounded-md text-slate-600 transition-colors"
              title="放大"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={() => handleZoom(0.85)}
              className="p-1.5 hover:bg-slate-100 rounded-md text-slate-600 transition-colors"
              title="缩小"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={resetViewport}
              className="p-1.5 hover:bg-slate-100 rounded-md text-slate-600 transition-colors"
              title="重置"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Dynamic Chapter Headers */}
        <div className="absolute top-16 left-0 right-0 grid grid-cols-12 gap-0 border-b border-dashed border-slate-100 px-4 text-center pointer-events-none">
          {Array.from({ length: chaptersCount }).map((_, i) => (
            <div 
              key={i} 
              style={{ 
                gridColumn: `${Math.round((12 / (chaptersCount + 1)) * (i + 1))} / span 1`,
                transform: 'translateX(-50%)'
              }}
              className="text-[10px] font-semibold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200"
            >
              第 {i + 1} 章节点群
            </div>
          ))}
        </div>

        {/* SVG Drawing Canvas */}
        <svg
          ref={svgRef}
          className="w-full h-full cursor-grab active:cursor-grabbing outline-none"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
        >
          {/* Arrow definition for link markers */}
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" className="fill-slate-300" />
            </marker>
            <marker
              id="arrow-selected"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" className="fill-indigo-600" />
            </marker>
          </defs>

          {/* Transform group for Pan and Zoom */}
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            
            {/* 1. Draw Chapter Separation Guides */}
            {Array.from({ length: chaptersCount }).map((_, i) => {
              const xPos = (width / (chaptersCount + 1)) * (i + 1);
              return (
                <line
                  key={i}
                  x1={xPos}
                  y1={30}
                  x2={xPos}
                  y2={height - 30}
                  className="stroke-slate-100"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
              );
            })}

            {/* 2. Draw Connection Paths */}
            {filteredRelations.map((rel) => {
              const sourceNode = nodesMap.get(rel.source);
              const targetNode = nodesMap.get(rel.target);
              if (!sourceNode || !targetNode) return null;

              const isSelected = selectedNode && 
                (selectedNode.label === rel.source || selectedNode.label === rel.target);

              // Calculate control points for a smooth cubic bezier curve
              const dx = targetNode.x - sourceNode.x;
              const dy = targetNode.y - sourceNode.y;
              const cx1 = sourceNode.x + dx * 0.4;
              const cy1 = sourceNode.y + dy * 0.1;
              const cx2 = sourceNode.x + dx * 0.6;
              const cy2 = targetNode.y - dy * 0.1;

              return (
                <g key={rel.id}>
                  <path
                    d={`M ${sourceNode.x} ${sourceNode.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${targetNode.x} ${targetNode.y}`}
                    fill="none"
                    className={`transition-all ${
                      isSelected 
                        ? 'stroke-indigo-500 stroke-2' 
                        : 'stroke-slate-200 stroke-1 hover:stroke-slate-400'
                    }`}
                    markerEnd={`url(#${isSelected ? 'arrow-selected' : 'arrow'})`}
                  />
                  {/* Subtle relation text on path mid-point */}
                  {isSelected && (
                    <g transform={`translate(${(sourceNode.x + targetNode.x) / 2}, ${(sourceNode.y + targetNode.y) / 2})`}>
                      <rect 
                        x="-45" 
                        y="-10" 
                        width="90" 
                        height="18" 
                        rx="3" 
                        className="fill-indigo-600 stroke-none"
                      />
                      <text
                        className="text-[8px] font-semibold fill-white"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        y="-1"
                      >
                        {rel.relationType}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* 3. Draw Nodes */}
            {filteredNodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isHighlighted = searchQuery !== '' && (
                node.label.toLowerCase().includes(searchQuery.toLowerCase())
              );
              
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  className="cursor-pointer transition-transform duration-200 hover:scale-105"
                  onClick={() => setSelectedNodeId(node.id)}
                >
                  {/* Outer circle for hover effect / selection highlight */}
                  <circle
                    r={isSelected ? 18 : isHighlighted ? 15 : 12}
                    className={`transition-all ${
                      isSelected 
                        ? 'fill-indigo-100 stroke-indigo-600 stroke-2' 
                        : isHighlighted
                        ? 'fill-amber-100 stroke-amber-500 stroke-2'
                        : 'fill-transparent stroke-transparent'
                    }`}
                  />
                  
                  {/* Main Node Circle */}
                  <circle
                    r={8}
                    className={`stroke-2 transition-all ${getNodeColor(node.type, isSelected)}`}
                  />

                  {/* Label Text with background shield for maximum contrast */}
                  <g transform="translate(0, 20)">
                    <rect
                      x={- (node.label.length * 5 + 8)}
                      y={-9}
                      width={node.label.length * 10 + 16}
                      height={16}
                      rx={4}
                      className="fill-white/90 stroke-slate-200/50 stroke-[0.5] shadow-sm backdrop-blur-sm"
                    />
                    <text
                      textAnchor="middle"
                      className={`text-[9px] font-bold ${
                        isSelected ? 'fill-indigo-700 font-extrabold' : 'fill-slate-700'
                      }`}
                    >
                      {node.label}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Empty State Banner */}
        {nodes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white pointer-events-none">
            <Share2 className="h-12 w-12 text-slate-300 animate-pulse mb-3" />
            <p className="text-slate-400 text-sm">等待书籍双循环分析完成生成知识图谱...</p>
          </div>
        )}
      </div>

      {/* Side Detail Panel (Col 1/4) */}
      <div className="bg-white border-l border-slate-200 h-full p-5 overflow-y-auto flex flex-col">
        {selectedNode ? (
          <div className="flex flex-col h-full">
            <div className="flex items-start justify-between mb-4">
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${getNodeBadgeClass(selectedNode.type)}`}>
                {getNodeTypeName(selectedNode.type)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                源自第 {selectedNode.chapterIndex} 章
              </span>
            </div>

            <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-2 mb-3">
              {selectedNode.label}
            </h3>

            <div className="flex-1">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Info className="h-3 w-3" />
                定义与背景描述
              </h4>
              <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 leading-relaxed mb-4">
                {selectedNode.description || '暂无描述信息。'}
              </p>

              {/* Connected relationships detail */}
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Filter className="h-3 w-3" />
                关联因果路径
              </h4>
              <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                {relations
                  .filter(r => r.source === selectedNode.label || r.target === selectedNode.label)
                  .map(r => {
                    const isSource = r.source === selectedNode.label;
                    return (
                      <div key={r.id} className="text-xs p-2 rounded bg-slate-50 border border-slate-100 hover:border-slate-200 transition-colors">
                        <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 mb-1">
                          <span>{isSource ? 'Out' : 'In'} - Chapter {r.chapterIndex}</span>
                          <span className="bg-slate-200 text-slate-600 px-1 rounded text-[8px] font-bold">{r.relationType}</span>
                        </div>
                        <div className="text-slate-700 mb-1">
                          {isSource ? (
                            <span>导致 ➔ <strong className="text-indigo-600">{r.target}</strong></span>
                          ) : (
                            <span>受 ➔ <strong className="text-emerald-600">{r.source}</strong> 依存</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 italic bg-white p-1 rounded mt-1 border border-slate-50">
                          “{r.description}”
                        </p>
                      </div>
                    );
                  })}
                {relations.filter(r => r.source === selectedNode.label || r.target === selectedNode.label).length === 0 && (
                  <p className="text-xs text-slate-400 italic">本节点暂无外部关系链路。</p>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-[10px] text-slate-400 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
              点击画布中的节点可切换属性详情。
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center text-slate-400">
            <Info className="h-8 w-8 mb-2 text-slate-300" />
            <p className="text-sm">点击画布中的节点</p>
            <p className="text-xs text-slate-400 mt-1">可查看该实体的多维定义、关联关系、溯源段落及因果路径。</p>
          </div>
        )}
      </div>
    </div>
  );
}
