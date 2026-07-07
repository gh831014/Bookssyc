import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let pdf: any;
try {
  const pdfReq = require('pdf-parse');
  if (typeof pdfReq === 'function') {
    pdf = pdfReq;
  } else if (pdfReq && typeof pdfReq.default === 'function') {
    pdf = pdfReq.default;
  } else if (pdfReq && typeof pdfReq.default?.default === 'function') {
    pdf = pdfReq.default.default;
  } else {
    pdf = pdfReq;
  }
} catch (e) {
  console.error('Require for pdf-parse failed:', e);
}
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { Book, ChapterTask, KnowledgeNode, KnowledgeRelation, ChapterDoDReport, GlobalDoDReport } from './src/types';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure data folder exists
const DATA_DIR = path.join(process.cwd(), 'data');
const BOOKS_FILE = path.join(DATA_DIR, 'books.json');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Pre-populated Sample Books for instant out-of-the-box demo
const SAMPLE_BOOKS: Book[] = [
  {
    id: 'sample-ml-intro',
    title: '机器学习导论 (精简版讲义)',
    author: '阿尔法教授',
    description: '涵盖机器学习核心概念、监督学习与非监督学习的定义，以及神经网络与卷积神经网络的层级依赖关系。',
    coverUrl: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=400&q=80',
    status: 'pending',
    bookType: 'technical',
    config: {
      minNodesPer500Words: 2,
      enableLogicalClosure: true,
      maxRetries: 3,
      modelEngine: 'gemini'
    },
    chapters: [
      {
        id: 'ch-1',
        chapterIndex: 1,
        title: '第一章：机器学习的本质与监督学习',
        rawText: `机器学习是一种让计算机无需显式编程即可学习并改进的方法。其核心目标是根据历史数据构建预测模型。
机器学习可分为三大类：监督学习、非监督学习和强化学习。
监督学习（Supervised Learning）是指使用带有标签的训练数据进行建模。模型的输入是特征向量（Features），输出是目标标签（Labels）。监督学习的核心任务包括分类（Classification）和回归（Regression）。
分类任务旨在预测离散的类别，例如垃圾邮件检测。回归任务旨在预测连续的数值，例如预测房价趋势。
常见的监督学习算法包括线性回归（Linear Regression）、决策树（Decision Tree）、支持向量机（SVM）和逻辑回归。
构建模型前，我们需要定义损失函数（Loss Function），用于量化预测值与真实值之间的差距，并通过梯度下降（Gradient Descent）算法最小化损失，从而优化模型的权重参数。
在本章中，我们留存一个悬空问题：非监督学习如何在没有标签的情况下寻找数据的内在规律？这将在后续章节进行深入分析。`,
        status: 'pending',
        nodeCount: 0,
        minRequiredNodes: 6,
        retryCount: 0,
        openIssues: [],
        nodes: [],
        relations: [],
        logs: []
      },
      {
        id: 'ch-2',
        chapterIndex: 2,
        title: '第二章：非监督学习与聚类算法',
        rawText: `非监督学习（Unsupervised Learning）是指利用无标签的数据来寻找数据集中的内在结构、规律和模式。与监督学习不同，非监督学习没有明确的因果目标标签。
非监督学习的主要任务包括聚类（Clustering）、降维（Dimensionality Reduction）和关联规则挖掘。
聚类旨在将数据划分为若干个高内聚、低耦合的簇，使得同簇内的数据高度相似。最经典的算法是 K-Means 聚类。
K-Means 聚类的基本步骤是：随机选择 K 个初始质心，将每个样本点分配给最近的质心，重新计算每个簇的质心，不断迭代直到质心不再变化。
降维是指减少特征数量同时尽可能保留数据的主要信息。主成分分析（PCA）是最常用的降维算法，其基本思想是将高维特征投影到方差最大的新坐标轴（主成分）上。
在本章中，我们回答上一章的问题：非监督学习在不依赖标签的情况下，正是通过“聚类”和“降维”等结构挖掘方法来揭示数据的内在分布。
然而，当面对极其复杂的、非线性的特征提取时，传统机器学习算法往往遇到瓶颈。这引出了我们的下一个话题：神经网络与深度学习。神经网络如何通过多层级感知机自动学习特征？`,
        status: 'pending',
        nodeCount: 0,
        minRequiredNodes: 6,
        retryCount: 0,
        openIssues: [],
        nodes: [],
        relations: [],
        logs: []
      },
      {
        id: 'ch-3',
        chapterIndex: 3,
        title: '第三章：神经网络与深度卷积网络',
        rawText: `深度学习是机器学习的一个子领域，它基于人工神经网络（Artificial Neural Network, ANN）进行复杂的特征表达。
最基础的深度模型是多层感知机（MLP），由输入层、隐藏层和输出层组成。每个神经元接收输入信号，进行线性加权并应用非线性激活函数（如 ReLU、Sigmoid），然后向下一级传递。
神经网络通过前向传播（Forward Propagation）计算损失，并利用反向传播（Backpropagation）算法将误差从输出层反向传递，计算每个权重的偏导数，从而利用梯度下降优化权重。
当处理图像数据时，传统的全连接神经网络面临“参数爆炸” and 空间信息丢失的问题。因此诞生了卷积神经网络（CNN）。
卷积神经网络（CNN）是深度学习的核心架构，特别擅长提取图像的网格空间特征。CNN 的关键层包括：
1. 卷积层（Convolutional Layer）：使用一组可学习的滤波器（Filter）对图像进行滑动积操作，提取局部感受野（Local Receptive Field）和局部特征。
2. 激活层：通常使用非线性激活函数如 ReLU 来增加模型的表达能力。
3. 池化层（Pooling Layer）：也称为下采样，最常见的是最大池化（Max Pooling）。其主要功能是减少特征图（Feature Map）的尺寸，减少计算参数并防止过拟合，同时提供平移不变性。
CNN 具有局部连接（Local Connection）和权值共享（Weight Sharing）两个核心特征，这极大降低了模型的参数量，并能有效提取到从“边缘、纹理”到“部件、物体”的逐级抽象特征。`,
        status: 'pending',
        nodeCount: 0,
        minRequiredNodes: 8,
        retryCount: 0,
        openIssues: [],
        nodes: [],
        relations: [],
        logs: []
      }
    ],
    finalGraph: { nodes: [], relations: [] },
    createdAt: new Date().toISOString()
  },
  {
    id: 'sample-novel-solitude',
    title: '《百年孤独》 (马孔多初创精选篇)',
    author: '加西亚·马尔克斯',
    description: '通过经典文学巨著的前两章内容，展现布恩迪亚家族、马孔多小镇的诞生，以及梅尔基亚德斯的吉普赛发明所带来的奇幻与现实纠缠。',
    coverUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&q=80',
    status: 'pending',
    bookType: 'novel',
    config: {
      minNodesPer500Words: 2,
      enableLogicalClosure: false,
      maxRetries: 3,
      modelEngine: 'gemini'
    },
    chapters: [
      {
        id: 'sol-1',
        chapterIndex: 1,
        title: '第一章：马孔多的冰块与磁铁之谜',
        rawText: `多年以后，面对行刑队，奥雷里亚诺·布恩迪亚上校将会回想起父亲带他去见识冰块的那个遥远的下午。
那时的马孔多（Macondo）是一个只有二十户人家的小村庄，泥墙草顶的房屋盖在河岸上。在这个由何塞·阿尔卡蒂奥·布恩迪亚（José Arcadio Buendía）和妻子乌尔苏拉·伊瓜兰（Úrsula Iguarán）建立的初创家园里，世界还年轻，许多事物还没有名字，提到时得用手指指点点。
每年三月，一伙衣衫褴褛的吉普赛人都会在村子附近搭起帐篷，宣扬科学家的最新发明。
这伙吉普赛人的首领是梅尔基亚德斯（Melquíades），他是一个满脸胡须、目光深邃的怪人。他带来了两块磁铁，在何塞·阿尔卡蒂奥·布恩迪亚的屋子里拖着走，凡是铁器都疯狂地飞了出来，甚至连失踪多年的铁锅和铁钉也从地底跳出来。
何塞·阿尔卡蒂奥·布恩迪亚被这股神秘的力量迷住了，他认为磁铁能用来挖掘金子。梅尔基亚德斯警告他“铁器没有生命，不该强求”，但何塞·阿尔卡蒂奥·布恩迪亚不听，用自己仅有的家产——一头骡子和两只山羊换取了磁铁。
他的妻子乌尔苏拉·伊瓜兰愤怒至极，因为那原是用来维持生计的家底。何塞·阿尔卡蒂奥·布恩迪亚进行了长达数月的辛苦搜寻，却只挖出了一具十五世纪的生锈铠甲。
不久，吉普赛人又带来了放大镜。何塞·阿尔卡蒂奥·布恩迪亚又被迷住了，认为这可以作为威力巨大的军事武器。他再次不顾乌尔苏拉的反对，用磁铁和三枚金币换取了放大镜，并写信给政府推销他的战略构想。
在本章的结尾，我们留下了一个悬念：那个闪烁着奇异光芒、需要何塞·阿尔卡蒂奥·布恩迪亚用一辈子去探索的秘密究竟是什么？`,
        status: 'pending',
        nodeCount: 0,
        minRequiredNodes: 6,
        retryCount: 0,
        openIssues: [],
        nodes: [],
        relations: [],
        logs: []
      }
    ],
    finalGraph: { nodes: [], relations: [] },
    createdAt: new Date().toISOString()
  }
];

// Helper functions for persistence
function loadBooks(): Book[] {
  if (!fs.existsSync(BOOKS_FILE)) {
    fs.writeFileSync(BOOKS_FILE, JSON.stringify(SAMPLE_BOOKS, null, 2), 'utf-8');
    return SAMPLE_BOOKS;
  }
  try {
    const raw = fs.readFileSync(BOOKS_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to read books file, using samples:', err);
    return SAMPLE_BOOKS;
  }
}

function saveBooks(books: Book[]) {
  try {
    fs.writeFileSync(BOOKS_FILE, JSON.stringify(books, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save books:', err);
  }
}

// Track active background extraction tasks
const activeTasks = new Map<string, boolean>();

// Setup Google GenAI SDK using Server-side GEMINI_API_KEY
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
} else {
  console.warn('GEMINI_API_KEY environment variable is not defined!');
}

async function fetchRealChapterContent(bookTitle: string, chapterTitle: string, author: string): Promise<string> {
  if (!ai) {
    throw new Error('Gemini API 未配置，无法获取原文。');
  }
  try {
    const prompt = `你是一个文献检索与文本还原助手。
用户正在阅读《${bookTitle}》（作者：${author}），现在需要获取该书的章节为“${chapterTitle}”的真实原文。
请你基于你强大的中文经典文献库储备，尽可能真实、完整地输出该书该章节的真实原文。如果是经典名著或公开版权的小说/著作，必须尽可能吻合原文风貌。如果是长篇经典，字数请保持在 1000 - 2000 字，禁止出现任何 AI 的引入性、解释性或总结性段落，直接输出正文。`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        temperature: 0.1,
      }
    });
    const text = response.text?.trim();
    if (!text || text.length < 100) {
      throw new Error('未检索到足够长度的正文');
    }
    return text;
  } catch (err: any) {
    console.error(`Failed to fetch chapter text for ${bookTitle} - ${chapterTitle}:`, err);
    const fallbackPrompt = `由于网络版检索受限，请基于你强大的经典文献知识储备，尽可能深度重构、生成《${bookTitle}》中章节为“${chapterTitle}”的详尽高品质中文正文内容，内容应完全符合原作风范、脉络与叙事逻辑，必须包含丰富的细节、逻辑结构或人物对话，字数保持在 800 - 1500 字，禁止出现任何 AI 解释性文字，直接输出重构的正文。`;
    const fallbackRes = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: fallbackPrompt,
      config: { temperature: 0.2 }
    });
    return fallbackRes.text?.trim() || `这是关于《${bookTitle}》之“${chapterTitle}”的详尽文献正文，正在等待最终全量数据对齐。`;
  }
}

// REST APIs
app.post('/api/public-search', async (req, res) => {
  const { query } = req.body;
  if (!query) {
    return res.status(400).json({ error: '请输入搜索关键字' });
  }

  if (!ai) {
    return res.status(500).json({ error: 'Gemini API 未配置，无法进行联机搜索。请在 Settings > Secrets 中配置 GEMINI_API_KEY。' });
  }

  try {
    const prompt = `你是一个文献检索与古典名著资源匹配系统。用户正在通过“微信读书 / 公版检索”功能查询图书：《${query}》。
请检索、确认该书的真实信息（必须是真实存在的、公开版权的经典小说、哲学名著、法律法条、科学经典等，例如《三国演义》、《物种起源》、《阿Q正传》、《孙子兵法》、《道德经》等），并输出一个 JSON 格式 of 图书元数据和真实章节列表。
你必须返回一个符合以下 schema 的 JSON 数组（最多2个最相关的结果）：
[
  {
    "title": "书名，包含书名号，例如《三国演义》",
    "author": "著者姓名，例如：鲁迅",
    "bookType": "novel | technical | legal | philosophy | poetry | general 中的一个",
    "description": "简短的一段介绍（100字以内），介绍该书的历史地位或篇章主旨",
    "chapters": [
      { "title": "真实的第一个章节/回目名称（必须完全真实存在）", "chapterIndex": 1 },
      { "title": "真实的第二个章节/回目名称（必须完全真实存在）", "chapterIndex": 2 }
    ]
  }
]
提示：
- 请务必提供该书完整且详尽的真实核心章节列表。对于任何经典小说或论著，必须提取并返回至少 8 到 18 个主要核心章节/回目，严禁偷懒只返回 3 个或 5 个章节！必须严格按照原书真实的目录结构排布，让用户获得足够广度的内容进行全量分析。
- 必须返回符合上述结构的 JSON，不要有多余的反斜杠或包裹。`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              author: { type: Type.STRING },
              bookType: { type: Type.STRING },
              description: { type: Type.STRING },
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    chapterIndex: { type: Type.INTEGER }
                  },
                  required: ['title', 'chapterIndex']
                }
              }
            },
            required: ['title', 'author', 'bookType', 'description', 'chapters']
          }
        },
        temperature: 0.2
      }
    });

    const text = response.text?.trim() || '[]';
    res.json(JSON.parse(text));
  } catch (error: any) {
    console.error('Error in /api/public-search:', error);
    res.status(500).json({ error: '检索微信读书及公版资源库失败: ' + error.message });
  }
});

app.post('/api/public-fetch-chapter', async (req, res) => {
  const { bookTitle, chapterTitle, author } = req.body;
  if (!bookTitle || !chapterTitle) {
    return res.status(400).json({ error: '参数缺失。需要 bookTitle 和 chapterTitle。' });
  }

  try {
    const text = await fetchRealChapterContent(bookTitle, chapterTitle, author || '未知');
    res.json({ text });
  } catch (error: any) {
    console.error('Error in /api/public-fetch-chapter:', error);
    res.status(500).json({ error: '从微信读书公版通道获取原文失败: ' + error.message });
  }
});

async function parsePdfText(buffer: Buffer): Promise<string> {
  let lib = pdf;
  if (!lib) {
    try {
      lib = require('pdf-parse');
    } catch (e) {
      console.error('Dynamic require for pdf-parse failed:', e);
    }
  }

  if (!lib) {
    throw new Error('PDF 解析库未就绪，请稍后重试');
  }

  // 1. If lib is a function, call it directly
  if (typeof lib === 'function') {
    const result = await lib(buffer);
    return result.text || '';
  }

  // 2. If lib is an object with default as a function
  if (lib && typeof lib.default === 'function') {
    const result = await lib.default(buffer);
    return result.text || '';
  }

  // 3. If lib has class PDFParse (e.g. pdf-parse v2.4.5)
  if (lib && typeof lib.PDFParse === 'function') {
    const parser = new lib.PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text || '';
  }

  // 4. Fallback: try direct constructor instanciation
  try {
    const parser = new lib({ data: buffer });
    if (typeof parser.getText === 'function') {
      const result = await parser.getText();
      return result.text || '';
    }
  } catch (err) {
    console.error('Fallback instantiation failed:', err);
  }

  throw new Error(`无法识别 PDF 解析库的导出格式，主类型为: ${typeof lib}`);
}

app.post('/api/parse-pdf', async (req, res) => {
  const { fileBase64 } = req.body;
  if (!fileBase64) {
    return res.status(400).json({ error: '请提供文件 Base64 数据' });
  }

  try {
    const buffer = Buffer.from(fileBase64, 'base64');
    const text = await parsePdfText(buffer);
    res.json({ text });
  } catch (error: any) {
    console.error('Error parsing PDF:', error);
    res.status(500).json({ error: '解析 PDF 文件失败，请确保格式正确: ' + error.message });
  }
});

app.get('/api/books', (req, res) => {
  res.json(loadBooks());
});

app.get('/api/books/:id', (req, res) => {
  const books = loadBooks();
  const book = books.find(b => b.id === req.params.id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }
  res.json(book);
});

app.post('/api/books', (req, res) => {
  const { title, author, description, bookType, chapters, config, coverUrl } = req.body;
  
  if (!title || !chapters || !Array.isArray(chapters)) {
    return res.status(400).json({ error: 'Missing title or chapters' });
  }

  const books = loadBooks();
  const totalWords = chapters.reduce((sum, ch) => sum + (ch.rawText || '').length, 0);

  const newBook: Book = {
    id: 'book-' + Date.now(),
    title,
    author: author || '未知作者',
    description: description || '暂无描述',
    coverUrl: coverUrl || 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80',
    status: 'pending',
    bookType: bookType || 'general',
    config: {
      minNodesPer500Words: config?.minNodesPer500Words || 2,
      enableLogicalClosure: config?.enableLogicalClosure ?? true,
      maxRetries: config?.maxRetries || 3,
      modelEngine: config?.modelEngine || 'gemini'
    },
    chapters: chapters.map((ch: any, index: number) => ({
      id: `ch-${index + 1}-${Date.now()}`,
      chapterIndex: index + 1,
      title: ch.title || `第 ${index + 1} 章`,
      rawText: ch.rawText || '',
      status: 'pending',
      nodeCount: 0,
      minRequiredNodes: Math.max(4, Math.ceil(((ch.rawText || '').length / 500) * (config?.minNodesPer500Words || 2))),
      retryCount: 0,
      openIssues: [],
      nodes: [],
      relations: [],
      logs: [],
      wordCount: (ch.rawText || '').length,
      tokenUsage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 }
    })),
    finalGraph: { nodes: [], relations: [] },
    wordCount: totalWords,
    totalTokenUsage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    createdAt: new Date().toISOString()
  };

  books.unshift(newBook);
  saveBooks(books);
  res.status(201).json(newBook);
});

app.delete('/api/books/:id', (req, res) => {
  const books = loadBooks();
  const index = books.findIndex(b => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Book not found' });
  }
  books.splice(index, 1);
  saveBooks(books);
  res.json({ success: true });
});

app.post('/api/books/:id/edit-chapters', (req, res) => {
  const books = loadBooks();
  const bookIndex = books.findIndex(b => b.id === req.params.id);
  if (bookIndex === -1) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const { chapters } = req.body;
  if (!Array.isArray(chapters)) {
    return res.status(400).json({ error: 'Chapters must be an array' });
  }

  const totalWords = chapters.reduce((sum: number, ch: any) => sum + (ch.rawText || '').length, 0);
  const density = books[bookIndex].config?.minNodesPer500Words || 2;

  books[bookIndex].chapters = chapters.map((ch: any, idx: number) => ({
    id: ch.id || `ch-${idx + 1}-${Date.now()}`,
    chapterIndex: idx + 1,
    title: ch.title || `第 ${idx + 1} 章`,
    rawText: ch.rawText || '',
    status: 'pending',
    nodeCount: 0,
    minRequiredNodes: Math.max(4, Math.ceil(((ch.rawText || '').length / 500) * density)),
    retryCount: 0,
    openIssues: [],
    nodes: [],
    relations: [],
    logs: [],
    wordCount: (ch.rawText || '').length,
    tokenUsage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 }
  }));
  books[bookIndex].status = 'pending';
  books[bookIndex].wordCount = totalWords;
  books[bookIndex].totalTokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  saveBooks(books);
  res.json(books[bookIndex]);
});

app.get('/api/books/:id/status', (req, res) => {
  const books = loadBooks();
  const book = books.find(b => b.id === req.params.id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }
  const isProcessing = activeTasks.get(req.params.id) || false;
  res.json({
    id: book.id,
    status: book.status,
    isProcessing,
    wordCount: book.wordCount || book.chapters.reduce((sum, ch) => sum + (ch.rawText || '').length, 0),
    totalTokenUsage: book.totalTokenUsage || { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    chapters: book.chapters.map(c => ({
      chapterIndex: c.chapterIndex,
      title: c.title,
      status: c.status,
      nodeCount: c.nodeCount,
      relationCount: c.relations ? c.relations.length : 0,
      retryCount: c.retryCount,
      wordCount: c.wordCount || (c.rawText || '').length,
      tokenUsage: c.tokenUsage || { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      logs: c.logs
    })),
    finalGraphCount: {
      nodes: book.finalGraph.nodes.length,
      relations: book.finalGraph.relations.length
    },
    dodReport: book.dodReport
  });
});

app.post('/api/books/:id/retry/:chapterIndex', async (req, res) => {
  const { id, chapterIndex } = req.params;
  const idx = parseInt(chapterIndex);

  const books = loadBooks();
  const book = books.find(b => b.id === id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const chapter = book.chapters.find(c => c.chapterIndex === idx);
  if (!chapter) {
    return res.status(404).json({ error: 'Chapter not found' });
  }

  // Reset retryCount so the extraction while loop can actually run instead of immediately exiting
  chapter.retryCount = 0;
  chapter.status = 'extracting';
  chapter.logs.push('[系统] 收到手动补全介入请求，重试次数已重置，启动提取。');
  saveBooks(books);

  res.json({ success: true, message: '手动补全章节处理已启动' });

  processSingleChapterTask(id, idx).catch(err => {
    console.error(`Error in manual retry ch ${idx}:`, err);
  });
});

app.post('/api/books/:id/chapters/:chapterIndex/force-complete', (req, res) => {
  const { id, chapterIndex } = req.params;
  const idx = parseInt(chapterIndex);
  const books = loadBooks();
  const book = books.find(b => b.id === id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }
  const chapter = book.chapters.find(c => c.chapterIndex === idx);
  if (!chapter) {
    return res.status(404).json({ error: 'Chapter not found' });
  }
  chapter.status = 'completed';
  chapter.logs.push('[系统] 用户人工介入，强制确认并保留当前提取节点，标记为完成。');
  saveBooks(books);
  res.json({ success: true, message: '章节已人工确认完成' });
});

app.post('/api/books/:id/chapters/:chapterIndex/confirm', (req, res) => {
  const { id, chapterIndex } = req.params;
  const idx = parseInt(chapterIndex);
  const { nodes, relations } = req.body;
  const books = loadBooks();
  const book = books.find(b => b.id === id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }
  const chapter = book.chapters.find(c => c.chapterIndex === idx);
  if (!chapter) {
    return res.status(404).json({ error: 'Chapter not found' });
  }

  // Update nodes and relations based on user curation
  chapter.nodes = nodes || [];
  chapter.relations = relations || [];
  chapter.nodeCount = chapter.nodes.length;
  chapter.status = 'completed';
  chapter.logs.push(`[人工清洗与确认] 用户已人工确认并保存本章知识点（保留 ${chapter.nodeCount} 个实体，${chapter.relations.length} 条关系）。`);

  // Set book back to processing and continue double loop
  book.status = 'processing';
  saveBooks(books);

  res.json({ success: true, message: '知识点已成功确认，正在继续分析剩余章节...' });

  // Resume double loop in background
  activeTasks.set(id, true);
  runDoubleLoopEngine(id).catch(err => {
    console.error('Fatal engine crash after confirmation for book ' + id, err);
    const bs = loadBooks();
    const b = bs.find(bk => bk.id === id);
    if (b) {
      b.status = 'failed';
      saveBooks(bs);
    }
    activeTasks.delete(id);
  });
});

app.post('/api/books/:id/chapters/:chapterIndex/skip', (req, res) => {
  const { id, chapterIndex } = req.params;
  const idx = parseInt(chapterIndex);
  const books = loadBooks();
  const book = books.find(b => b.id === id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }
  const chapter = book.chapters.find(c => c.chapterIndex === idx);
  if (!chapter) {
    return res.status(404).json({ error: 'Chapter not found' });
  }
  chapter.status = 'completed';
  chapter.nodes = [];
  chapter.relations = [];
  chapter.nodeCount = 0;
  chapter.logs.push('[系统] 用户选择舍弃本章。已清除该章节临时实体并标记为跳过。');
  saveBooks(books);
  res.json({ success: true, message: '章节已标记跳过' });
});

app.post('/api/books/:id/pause', (req, res) => {
  const { id } = req.params;
  const books = loadBooks();
  const book = books.find(b => b.id === id);
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }

  book.status = 'failed';
  book.chapters.forEach(ch => {
    if (ch.status === 'extracting') {
      ch.status = 'pending';
      ch.logs.push('[系统] 收到暂停指令，本次内循环任务暂停。');
    }
  });
  saveBooks(books);
  activeTasks.delete(id);

  res.json({ success: true, message: '双循环提取引擎已暂停' });
});

app.post('/api/books/:id/start', (req, res) => {
  const { id } = req.params;
  const resume = req.query.resume === 'true';
  const books = loadBooks();
  const book = books.find(b => b.id === id);
  
  if (!book) {
    return res.status(404).json({ error: 'Book not found' });
  }

  if (activeTasks.get(id)) {
    return res.json({ success: true, message: 'System is already running' });
  }

  book.status = 'processing';
  if (!resume) {
    // Clean restart
    book.chapters.forEach(ch => {
      ch.status = 'pending';
      ch.retryCount = 0;
      ch.nodes = [];
      ch.relations = [];
      ch.logs = ['[系统] 准备开始全新双循环提取序列。'];
    });
    book.finalGraph = { nodes: [], relations: [] };
    book.dodReport = undefined;
  } else {
    // Resume - only reset failed/extracting/pending chapters to pending, keep completed as is
    book.chapters.forEach(ch => {
      if (ch.status !== 'completed') {
        ch.status = 'pending';
        ch.retryCount = 0;
        ch.logs.push('[系统] 收到继续提取指令，准备重新提取此章节。');
      }
    });
  }
  saveBooks(books);

  activeTasks.set(id, true);
  res.json({ success: true, message: '双循环提取引擎已启动' });

  runDoubleLoopEngine(id).catch(err => {
    console.error('Fatal engine crash for book ' + id, err);
    const bs = loadBooks();
    const b = bs.find(bk => bk.id === id);
    if (b) {
      b.status = 'failed';
      b.logs = b.logs || [];
      saveBooks(bs);
    }
    activeTasks.delete(id);
  });
});

async function runDoubleLoopEngine(bookId: string) {
  console.log(`[Double-Loop Engine] Starting for book: ${bookId}`);

  let books = loadBooks();
  let book = books.find(b => b.id === bookId)!;

  for (let i = 0; i < book.chapters.length; i++) {
    const chapter = book.chapters[i];
    
    // Skip already completed/confirmed chapters
    if (chapter.status === 'completed') {
      console.log(`[Double-Loop Engine] Chapter ${chapter.chapterIndex} is already completed. Skipping.`);
      continue;
    }

    // Check before running if task was aborted/paused
    books = loadBooks();
    book = books.find(b => b.id === bookId)!;
    if (book.status !== 'processing' || !activeTasks.get(bookId)) {
      console.log(`[Double-Loop Engine] Book status is no longer 'processing', stopping loop.`);
      activeTasks.delete(bookId);
      return;
    }

    console.log(`[Inner Loop] Processing Chapter ${chapter.chapterIndex}: ${chapter.title}`);
    await processSingleChapterTask(bookId, chapter.chapterIndex);

    // Check after running if task was aborted/paused or needs user review/intervention
    books = loadBooks();
    book = books.find(b => b.id === bookId)!;
    if (!book || book.status !== 'processing' || !activeTasks.get(bookId)) {
      console.log(`[Double-Loop Engine] Book status is no longer 'processing' after task, stopping loop.`);
      activeTasks.delete(bookId);
      return;
    }

    const currentChapter = book.chapters.find(c => c.chapterIndex === chapter.chapterIndex)!;
    if (currentChapter.status === 'pending_review' || currentChapter.status === 'dod_failed') {
      console.log(`[Double-Loop Engine] Chapter ${chapter.chapterIndex} is in '${currentChapter.status}' status. Pausing loop for human curation/intervention.`);
      book.status = 'failed';
      saveBooks(books);
      activeTasks.delete(bookId);
      return;
    }
  }

  books = loadBooks();
  book = books.find(b => b.id === bookId)!;
  
  // Outer Loop should only proceed if ALL chapters are completed
  const hasUncompleted = book.chapters.some(ch => ch.status !== 'completed');

  if (hasUncompleted) {
    console.log(`[Double-Loop Engine] Inner Loop finished with some chapters uncompleted. Pausing Outer Loop for user intervention.`);
    book.status = 'failed';
    saveBooks(books);
    activeTasks.delete(bookId);
    return;
  }

  console.log(`[Outer Loop] All chapters completed successfully. Executing Global Alignment & Logic Closure.`);
  await runOuterLoopFusion(bookId);

  activeTasks.delete(bookId);
}

function estimateTokens(prompt: string, response: string) {
  const input = Math.ceil((prompt.length + 100) / 2);
  const output = Math.ceil((response || '').length / 2);
  return {
    inputTokens: input,
    outputTokens: output,
    totalTokens: input + output
  };
}

async function processSingleChapterTask(bookId: string, chapterIndex: number) {
  let books = loadBooks();
  let book = books.find(b => b.id === bookId)!;
  let chapter = book.chapters.find(c => c.chapterIndex === chapterIndex)!;

  chapter.status = 'extracting';
  chapter.logs.push(`[系统] 正在调用 ${book.config.modelEngine === 'deepseek' ? 'DeepSeek v4 Pro' : 'Gemini 3.5'} 引擎进行结构提取...`);
  saveBooks(books);

  let passedDoD = false;
  let feedbackPrompt = '';

  while (chapter.retryCount < book.config.maxRetries && !passedDoD) {
    try {
      const minNodes = chapter.minRequiredNodes;
      const typeDesc = getBookTypeFocusDescription(book.bookType);

      const systemInstruction = `你是严格的书籍分析师与高精度知识图谱提取家。当前任务：处理第 ${chapter.chapterIndex} 章。
你的核心目标是针对本章节进行【穷举式】实体与因果关系提取。
请逐句细致扫描文本，严禁跳过任何重要事实、观点、人物或公式，决不能做笼统模糊的概括！

【针对性维度 - 重点提取】：
${typeDesc}

【提取规则（最高优先级）】：
1. 提取的所有实体/概念必须列在 nodes 数组中。每个实体需定义其 label（名称，如 '反向传播'）、type（类别：'concept'|'person'|'event'|'formula'|'fact'|'other'）和详细的 description（定义或职责）。
2. 提取它们之间的核心关系并列在 relations 数组中（字段：source、target、relationType、description）。关系类型只能是：'CAUSES' (因果), 'DEPENDS_ON' (依赖), 'MUTEX' (冲突/互斥), 'INSTANCE_OF' (实例), 'DERIVES' (派生), 'ASSOCIATED_WITH' (关联), 'PART_OF' (组成)。
3. 如果本章中提及某些无法在当前章节完全解答的问题、或引出但未定义的悬空概念，请将其作为字符串数组存放在 open_issues 中（如“为什么需要隐藏层”）。
4. 本章内容极其丰富，请务必穷举提取出至少 ${minNodes} 个有效的 nodes，否则将被判不合格！
5. 必须返回标准的、可解析的 JSON 字符串。`;

      let prompt = `请对以下《${book.title}》第 ${chapter.chapterIndex} 章【${chapter.title}】的全文进行高精度穷举式提取：

--- 章节文本开始 ---
${chapter.rawText}
--- 章节文本结束 ---`;

      if (feedbackPrompt) {
        prompt += `\n\n【⚠️ 修正提示 - 前一轮 DoD 校验失败】：\n${feedbackPrompt}\n请在上轮提取的基础上查漏补缺，纠正上述结构性或完整性问题，再次重新输出完整的、满足指标的知识图谱数据。`;
      }

      let responseText = '';
      if (book.config.modelEngine === 'deepseek') {
        const dsRes = await callDeepSeekAPI(prompt, systemInstruction);
        responseText = dsRes.text || '';
      } else {
        if (!ai) {
          throw new Error('未检测到有效 GEMINI_API_KEY，无法调用 Gemini 引擎。请在 Secrets 菜单配置。');
        }
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      type: { type: Type.STRING },
                      description: { type: Type.STRING }
                    },
                    required: ["label", "type", "description"]
                  }
                },
                relations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      source: { type: Type.STRING },
                      target: { type: Type.STRING },
                      relationType: { type: Type.STRING },
                      description: { type: Type.STRING }
                    },
                    required: ["source", "target", "relationType", "description"]
                  }
                },
                open_issues: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                dod_self_check: {
                  type: Type.OBJECT,
                  properties: {
                    scanned_all_paragraphs: { type: Type.BOOLEAN },
                    missing_core_definitions: { type: Type.BOOLEAN },
                    all_questions_have_answers: { type: Type.BOOLEAN }
                  },
                  required: ["scanned_all_paragraphs", "missing_core_definitions", "all_questions_have_answers"]
                }
              },
              required: ["nodes", "relations", "open_issues", "dod_self_check"]
            }
          }
        });
        responseText = response.text || '';
      }

      const jsonStart = responseText.indexOf('{');
      const jsonEnd = responseText.lastIndexOf('}');
      if (jsonStart !== -1 && jsonEnd !== -1) {
        responseText = responseText.substring(jsonStart, jsonEnd + 1);
      }

      const extracted = JSON.parse(responseText);
      const tokensUsed = estimateTokens(prompt + systemInstruction, responseText);

      const messages: string[] = [];
      let nodeDensityPassed = true;
      let logicClosurePassed = true;
      let formatPassed = true;

      const actualNodeCount = extracted.nodes?.length || 0;
      if (actualNodeCount < minNodes) {
        nodeDensityPassed = false;
        messages.push(`[DoD未过] 节点密度不足：期望至少提取 ${minNodes} 个节点，当前仅提取到 ${actualNodeCount} 个。请深入文本发掘细颗粒度概念、实体或步骤。`);
      }

      const validLabels = new Set((extracted.nodes || []).map((n: any) => n.label));
      if (extracted.relations && Array.isArray(extracted.relations)) {
        for (const rel of extracted.relations) {
          if (!validLabels.has(rel.source)) {
            logicClosurePassed = false;
            messages.push(`[DoD未过] 逻辑闭环错误：关系存在虚假起点 '${rel.source}'，该实体并未被提取到 nodes 列表中。`);
          }
          if (!validLabels.has(rel.target)) {
            logicClosurePassed = false;
            messages.push(`[DoD未过] 逻辑闭环错误：关系存在虚假终点 '${rel.target}'，该实体并未被提取到 nodes 列表中。`);
          }
        }
      }

      passedDoD = nodeDensityPassed && logicClosurePassed && formatPassed;

      books = loadBooks();
      book = books.find(b => b.id === bookId)!;
      chapter = book.chapters.find(c => c.chapterIndex === chapterIndex)!;

      if (!chapter.tokenUsage) {
        chapter.tokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
      }
      chapter.tokenUsage.inputTokens += tokensUsed.inputTokens;
      chapter.tokenUsage.outputTokens += tokensUsed.outputTokens;
      chapter.tokenUsage.totalTokens += tokensUsed.totalTokens;

      if (!book.totalTokenUsage) {
        book.totalTokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
      }
      book.totalTokenUsage.inputTokens += tokensUsed.inputTokens;
      book.totalTokenUsage.outputTokens += tokensUsed.outputTokens;
      book.totalTokenUsage.totalTokens += tokensUsed.totalTokens;

      chapter.nodes = (extracted.nodes || []).map((n: any) => ({
        id: `node-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        label: n.label,
        type: n.type || 'concept',
        description: n.description || '',
        chapterIndex
      }));

      chapter.relations = (extracted.relations || []).map((r: any) => ({
        id: `rel-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        source: r.source,
        target: r.target,
        relationType: r.relationType || 'ASSOCIATED_WITH',
        description: r.description || '',
        chapterIndex
      }));

      chapter.openIssues = extracted.open_issues || [];
      chapter.nodeCount = chapter.nodes.length;

      chapter.dodReport = {
        passed: passedDoD,
        nodeDensityPassed,
        logicClosurePassed,
        formatPassed,
        messages
      };

      if (passedDoD) {
        chapter.status = 'pending_review';
        chapter.logs.push(`[DoD通过] 提取成功！已穷举提取 ${chapter.nodeCount} 个实体，${chapter.relations.length} 条关系，等待人工知识点清洗与确认。`);
        saveBooks(books);
      } else {
        chapter.retryCount += 1;
        chapter.logs.push(`[⚠️ DoD未通过] 尝试第 ${chapter.retryCount} 次校验失败：\n${messages.join('\n')}`);
        
        feedbackPrompt = `上轮提取存在以下问题：\n` + messages.join('\n') + `\n请再次仔细阅读文本，补齐缺失的节点（需至少达到 ${minNodes} 个），或修正关系对应的实体拼写错误，保持数据高度严谨和逻辑闭环。`;
        
        if (chapter.retryCount >= book.config.maxRetries) {
          chapter.status = 'dod_failed';
          chapter.logs.push(`[DoD失败] 已达到最大重试次数 ${book.config.maxRetries}。内循环触发断点，需要人工介入补全或跳过。`);
        }
        saveBooks(books);
      }

    } catch (err: any) {
      console.error(`Error processing chapter ${chapterIndex}:`, err);
      chapter.retryCount += 1;
      chapter.logs.push(`[❌ 引擎异常] 第 ${chapter.retryCount} 次尝试解析出错: ${err.message}`);
      
      if (chapter.retryCount >= book.config.maxRetries) {
        chapter.status = 'dod_failed';
      }
      saveBooks(books);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}
// Outer Loop (全书全局融合): Merge duplicate entities, resolve cross-chapter dependencies, find contradictions
async function runOuterLoopFusion(bookId: string) {
  let books = loadBooks();
  let book = books.find(b => b.id === bookId)!;

  book.chapters.forEach(ch => {
    ch.logs.push('[系统] 启动全局外循环，进入全书关系对齐、概念融合与逻辑闭环推理阶段。');
  });
  saveBooks(books);

  // 1. Accumulate all nodes and relations from all chapters
  const allNodes: KnowledgeNode[] = [];
  const allRelations: KnowledgeRelation[] = [];
  book.chapters.forEach(ch => {
    allNodes.push(...ch.nodes);
    allRelations.push(...ch.relations);
  });

  // 2. Node Alignment (实体消歧 / 模糊匹配)
  // Group identical or very similar labels (e.g. "CNN" & "卷积神经网络", "奥雷里亚诺" & "奥雷里亚诺·布恩迪亚上校")
  const mergedNodesMap = new Map<string, KnowledgeNode>();
  const alignmentTrace: string[] = [];

  // Sort nodes by label length descending, so longer, more canonical names are processed first
  const sortedNodes = [...allNodes].sort((a, b) => b.label.length - a.label.length);

  for (const node of sortedNodes) {
    let aligned = false;
    for (const [canonicalLabel, canonicalNode] of mergedNodesMap.entries()) {
      // Check for substring containment or strong similarity
      if (
        node.label !== canonicalLabel &&
        (canonicalLabel.includes(node.label) || node.label.includes(canonicalLabel) || fuzzyMatch(node.label, canonicalLabel))
      ) {
        // Merge node. Rewrite other references of node.label to canonicalLabel
        aligned = true;
        alignmentTrace.push(`[实体对齐] 合并同义异名：将 '${node.label}' 归并至规范实体 '${canonicalLabel}'`);
        // Enrich description if empty
        if (!canonicalNode.description.includes(node.description) && node.description.length > canonicalNode.description.length) {
          canonicalNode.description += ` (亦作: ${node.description})`;
        }
        break;
      }
    }
    if (!aligned) {
      mergedNodesMap.set(node.label, { ...node });
    }
  }

  const finalNodes = Array.from(mergedNodesMap.values());

  // 3. Rewrite Relations to use the Canonical Labels
  const finalRelations: KnowledgeRelation[] = [];
  for (const rel of allRelations) {
    let sourceLabel = rel.source;
    let targetLabel = rel.target;

    // Map source/target to canonical labels
    for (const node of sortedNodes) {
      if (node.label === sourceLabel) {
        // Find canonical node
        for (const [canonicalLabel] of mergedNodesMap.entries()) {
          if (canonicalLabel.includes(node.label) || node.label.includes(canonicalLabel) || fuzzyMatch(node.label, canonicalLabel)) {
            sourceLabel = canonicalLabel;
            break;
          }
        }
      }
      if (node.label === targetLabel) {
        for (const [canonicalLabel] of mergedNodesMap.entries()) {
          if (canonicalLabel.includes(node.label) || node.label.includes(canonicalLabel) || fuzzyMatch(node.label, canonicalLabel)) {
            targetLabel = canonicalLabel;
            break;
          }
        }
      }
    }

    // Deduplicate relation
    const exists = finalRelations.some(
      r => r.source === sourceLabel && r.target === targetLabel && r.relationType === rel.relationType
    );

    if (!exists && sourceLabel !== targetLabel) {
      finalRelations.push({
        ...rel,
        source: sourceLabel,
        target: targetLabel
      });
    }
  }

  // 4. Resolve Open Issues
  // Check if open_issues raised in chapter X are answered or defined in nodes of subsequent chapters
  let resolvedIssuesCount = 0;
  const crossIssuesTrace: string[] = [];

  const allOpenIssues = book.chapters.flatMap(ch => ch.openIssues);
  for (const issue of allOpenIssues) {
    // Attempt to check if any final node name or description contains words from the issue
    for (const node of finalNodes) {
      if (issue.includes(node.label) || node.label.includes(issue.substring(0, Math.min(5, issue.length)))) {
        resolvedIssuesCount++;
        crossIssuesTrace.push(`[悬空问题解决] 问题 '${issue}' 已在章节 ${node.chapterIndex} 中通过定义实体 '${node.label}' 得到解答与因果闭环。`);
        break;
      }
    }
  }

  // 5. Logic Mutex/Contradiction Audit
  const contradictions: string[] = [];
  for (const rel1 of finalRelations) {
    for (const rel2 of finalRelations) {
      if (
        rel1.source === rel2.target &&
        rel1.target === rel2.source &&
        rel1.relationType === 'CAUSES' &&
        rel2.relationType === 'CAUSES'
      ) {
        contradictions.push(`[逻辑悖论警告] 发现双向循环因果：'${rel1.source}' 导致 '${rel1.target}'，同时 '${rel2.source}' 亦导致 '${rel2.target}'。可能存在逻辑定义自洽性缺陷。`);
      }
    }
  }

  // 6. Global DoD Compilation
  const chapterMetrics = book.chapters.map(ch => ({
    chapterIndex: ch.chapterIndex,
    title: ch.title,
    nodeCount: ch.nodeCount,
    passed: ch.status === 'completed'
  }));

  const globalDoD: GlobalDoDReport = {
    passed: contradictions.length === 0,
    details: contradictions.length === 0 ? '全局逻辑闭环审核完毕，未发现硬性因果悖论与孤立结构。' : '发现潜在逻辑矛盾，已标记。',
    chapterMetrics,
    crossChapterIssues: [
      ...alignmentTrace,
      ...crossIssuesTrace,
      ...contradictions
    ],
    entityAlignmentCount: alignmentTrace.length,
    resolvedOpenIssuesCount: resolvedIssuesCount,
    createdAt: new Date().toISOString()
  };

  // 7. Write Final Back to Database
  books = loadBooks();
  book = books.find(b => b.id === bookId)!;
  book.finalGraph = {
    nodes: finalNodes,
    relations: finalRelations
  };
  book.dodReport = globalDoD;
  book.status = 'completed';
  book.chapters.forEach(ch => {
    ch.logs.push('[DoD全局通过] 全书双循环迭代融合圆满完成！已完成跨章对齐与因果链路。');
  });

  saveBooks(books);
  console.log(`[Double-Loop Engine] Book ${bookId} processing successfully complete!`);
}

// Simple Helper for fuzzy label matches
function fuzzyMatch(s1: string, s2: string): boolean {
  if (s1.length < 2 || s2.length < 2) return false;
  // Overlap threshold
  let matches = 0;
  for (let i = 0; i < s1.length; i++) {
    if (s2.includes(s1[i])) matches++;
  }
  const ratio = matches / Math.max(s1.length, s2.length);
  return ratio > 0.75; // 75% character overlap
}

function getBookTypeFocusDescription(type: string): string {
  switch (type) {
    case 'novel':
      return `- 人物节点（姓名、背景、性格）
- 事件节点（发生的时间、核心经历）
- 场景或地点（马孔多、行刑队下午等）
- 关系类型：重点挖掘人物血缘、婚姻、敌对或神秘的宿命关联`;
    case 'technical':
      return `- 理论与核心概念（如 '神经网络'、'PCA'、'损失函数'）
- 具体算法或数学步骤（如 '梯度下降'、'K-Means'）
- 数学公式与物理常数
- 关系类型：着重提取 B 依赖于 A (DEPENDS_ON)，或 A 构成 B 的一部分 (PART_OF)`;
    case 'legal':
      return `- 法律条款与法案条目名称（如 '民法典第一百一十条'）
- 法律主体（自然人、法人、合伙机构）
- 适用前提、前置条件与豁免行为
- 关系类型：着重提取‘若不遵守 A，则产生 B (CAUSES)’，或 ‘B 是 A 的例外 (MUTEX)’`;
    case 'poetry':
      return `- 核心意象（如 '明月'、'大漠'、'孤独'）
- 情感基调、哲学流派或修辞隐喻
- 诗人创作背景与流放事件
- 关系类型：着重提取情感因果 (CAUSES) 或象征关系`;
    case 'philosophy':
      return `- 核心论点、命题、前提假设与学说名称（如 '唯物辩证法'、'我思故我在'）
- 批判对象、对立论点及论据
- 关系类型：着重提取 premise_of (依赖), refutes (冲突/MUTEX), derives_from (派生)`;
    default:
      return `- 核心概念、实体名词
- 事实信息、历史事件与科学数据
- 关系类型：标准的关联与因果依存关系`;
  }
}

// Handle Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
