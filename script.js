// ========== JS文件加载确认 ==========
console.log('%c========== script.js 已加载 ==========', 'color: #4CAF50; font-weight: bold; font-size: 14px;');
console.log('加载时间:', new Date().toISOString());
console.log('用户代理:', navigator.userAgent);
console.log('==========================================\n');

// 全局变量
let originalImage = null;
let originalImageData = null;
let detectedQRCodes = [];
let qrReplacements = {}; // 存储每个二维码的替换图片
let canvas = null;
let ctx = null;
let previewCanvas = null;
let previewCtx = null;
let activeQRIndex = -1;
let blinkInterval = null;
let blinkState = 0; // 0=红色, 1=绿色

// 绘制工具相关变量
let drawingMode = null; // 'rect' 或 'circle'
let isDrawing = false;
let startX = 0;
let startY = 0;
let currentX = 0;
let currentY = 0;

// DOM元素
const elements = {
    imageInput: null,
    originalImage: null,
    originalImagePreview: null,
    scanSection: null,
    scanBtn: null,
    scanStatus: null,
    resultSection: null,
    qrCodeList: null,
    qrCount: null,
    replaceSection: null,
    replaceActionSection: null,
    replaceBtn: null,
    replaceInfo: null,
    outputSection: null,
    resultImage: null,
    downloadBtn: null,
    imageUploadArea: null,
    previewCanvas: null,
    rectTool: null,
    circleTool: null,
    clearDrawing: null,
    drawHint: null
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    console.log('%c========== DOM加载完成 ==========', 'color: #2196F3; font-weight: bold; font-size: 14px;');
    console.log('开始初始化...');
    
    console.log('1. 初始化DOM元素引用...');
    initElements();
    console.log('✓ DOM元素引用初始化完成');
    
    console.log('2. 初始化事件监听器...');
    initEventListeners();
    console.log('✓ 事件监听器初始化完成');
    
    console.log('3. 初始化Canvas...');
    canvas = document.getElementById('canvas');
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    console.log('✓ 主Canvas初始化完成');
    
    // 确保previewCanvas正确初始化
    if (!elements.previewCanvas) {
        console.error('❌ previewCanvas元素未找到');
    } else {
        console.log('✓ previewCanvas元素已找到');
    }
    previewCanvas = elements.previewCanvas;
    previewCtx = previewCanvas.getContext('2d');
    console.log('✓ 预览Canvas初始化完成');
    
    console.log('%c========== 初始化完成 ==========', 'color: #4CAF50; font-weight: bold; font-size: 14px;');
    console.log('页面已准备就绪，等待用户操作\n');
});

// 初始化DOM元素引用
function initElements() {
    elements.imageInput = document.getElementById('imageInput');
    elements.originalImage = document.getElementById('originalImage');
    elements.originalImagePreview = document.getElementById('originalImagePreview');
    elements.scanSection = document.getElementById('scanSection');
    elements.scanBtn = document.getElementById('scanBtn');
    elements.scanStatus = document.getElementById('scanStatus');
    elements.resultSection = document.getElementById('resultSection');
    elements.qrCodeList = document.getElementById('qrCodeList');
    elements.qrCount = document.getElementById('qrCount');
    elements.replaceSection = document.getElementById('replaceSection');
    elements.replaceActionSection = document.getElementById('replaceActionSection');
    elements.replaceBtn = document.getElementById('replaceBtn');
    elements.replaceInfo = document.getElementById('replaceInfo');
    elements.outputSection = document.getElementById('outputSection');
    elements.resultImage = document.getElementById('resultImage');
    elements.downloadBtn = document.getElementById('downloadBtn');
    elements.imageUploadArea = document.getElementById('imageUploadArea');
    elements.previewCanvas = document.getElementById('previewCanvas');
    elements.rectTool = document.getElementById('rectTool');
    elements.circleTool = document.getElementById('circleTool');
    elements.clearDrawing = document.getElementById('clearDrawing');
    elements.drawHint = document.getElementById('drawHint');
}

// 初始化事件监听器
function initEventListeners() {
    // 原始图片上传
    elements.imageInput.addEventListener('change', handleImageUpload);
    
    // 扫描按钮
    elements.scanBtn.addEventListener('click', () => {
        console.log('\n%c========== 用户点击扫描按钮 ==========', 'color: #FF9800; font-weight: bold; font-size: 14px;');
        console.log('触发时间:', new Date().toISOString());
        scanQRCodes();
    });
    
    // 替换按钮
    elements.replaceBtn.addEventListener('click', replaceQRCodes);
    
    // 下载按钮
    elements.downloadBtn.addEventListener('click', downloadResult);
    
    // 拖拽上传 - 原始图片
    setupDragAndDrop(elements.imageUploadArea, handleImageFile);
    
    // 绘制工具按钮
    elements.rectTool.addEventListener('click', () => toggleDrawingMode('rect'));
    elements.circleTool.addEventListener('click', () => toggleDrawingMode('circle'));
    elements.clearDrawing.addEventListener('click', clearCurrentDrawing);
    
    // 画布绘制事件
    elements.previewCanvas.addEventListener('mousedown', handleCanvasMouseDown);
    elements.previewCanvas.addEventListener('mousemove', handleCanvasMouseMove);
    elements.previewCanvas.addEventListener('mouseup', handleCanvasMouseUp);
    elements.previewCanvas.addEventListener('mouseleave', handleCanvasMouseLeave);
}

// 切换绘制模式
function toggleDrawingMode(mode) {
    if (drawingMode === mode) {
        // 取消当前模式
        drawingMode = null;
        elements.rectTool.classList.remove('active');
        elements.circleTool.classList.remove('active');
        elements.previewCanvas.style.cursor = 'default';
        elements.drawHint.textContent = '';
    } else {
        // 激活新模式
        drawingMode = mode;
        elements.rectTool.classList.toggle('active', mode === 'rect');
        elements.circleTool.classList.toggle('active', mode === 'circle');
        elements.previewCanvas.style.cursor = 'crosshair';
        
        const modeName = mode === 'rect' ? '矩形' : '圆形';
        elements.drawHint.textContent = `🖱️ 在预览图上拖动鼠标绘制${modeName}区域`;
    }
}

// 画布鼠标按下
function handleCanvasMouseDown(e) {
    if (!drawingMode) return;
    
    const rect = elements.previewCanvas.getBoundingClientRect();
    const scaleX = elements.previewCanvas.width / rect.width;
    const scaleY = elements.previewCanvas.height / rect.height;
    
    startX = (e.clientX - rect.left) * scaleX;
    startY = (e.clientY - rect.top) * scaleY;
    isDrawing = true;
    
    elements.clearDrawing.style.display = 'inline-block';
}

// 画布鼠标移动
function handleCanvasMouseMove(e) {
    if (!isDrawing || !drawingMode) return;
    
    const rect = elements.previewCanvas.getBoundingClientRect();
    const scaleX = elements.previewCanvas.width / rect.width;
    const scaleY = elements.previewCanvas.height / rect.height;
    
    currentX = (e.clientX - rect.left) * scaleX;
    currentY = (e.clientY - rect.top) * scaleY;
    
    // 重新绘制预览（包括正在绘制的形状）
    drawPreviewWithDrawing();
}

// 画布鼠标抬起
function handleCanvasMouseUp(e) {
    if (!isDrawing || !drawingMode) return;
    
    const rect = elements.previewCanvas.getBoundingClientRect();
    const scaleX = elements.previewCanvas.width / rect.width;
    const scaleY = elements.previewCanvas.height / rect.height;
    
    currentX = (e.clientX - rect.left) * scaleX;
    currentY = (e.clientY - rect.top) * scaleY;
    
    // 完成绘制，添加到识别列表
    addManualQRCode();
    
    isDrawing = false;
    elements.clearDrawing.style.display = 'none';
    
    // 取消绘制模式
    toggleDrawingMode(drawingMode);
}

// 画布鼠标离开
function handleCanvasMouseLeave() {
    if (isDrawing) {
        isDrawing = false;
        elements.clearDrawing.style.display = 'none';
        drawPreview();
    }
}

// 清除当前绘制
function clearCurrentDrawing() {
    isDrawing = false;
    elements.clearDrawing.style.display = 'none';
    drawPreview();
}

// 绘制预览图（包括正在绘制的形状）
function drawPreviewWithDrawing() {
    // 先绘制基础预览
    drawPreview();
    
    if (!isDrawing) return;
    
    // 绘制正在绘制的形状
    previewCtx.strokeStyle = '#f44336';
    previewCtx.lineWidth = 3;
    previewCtx.setLineDash([5, 5]);
    
    if (drawingMode === 'rect') {
        const width = currentX - startX;
        const height = currentY - startY;
        previewCtx.strokeRect(startX, startY, width, height);
    } else if (drawingMode === 'circle') {
        const centerX = (startX + currentX) / 2;
        const centerY = (startY + currentY) / 2;
        const radiusX = Math.abs(currentX - startX) / 2;
        const radiusY = Math.abs(currentY - startY) / 2;
        
        previewCtx.beginPath();
        previewCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
        previewCtx.stroke();
    }
    
    previewCtx.setLineDash([]);
}

// 添加手动绘制的二维码区域
function addManualQRCode() {
    let x, y, width, height;
    
    if (drawingMode === 'rect') {
        x = Math.min(startX, currentX);
        y = Math.min(startY, currentY);
        width = Math.abs(currentX - startX);
        height = Math.abs(currentY - startY);
    } else if (drawingMode === 'circle') {
        const centerX = (startX + currentX) / 2;
        const centerY = (startY + currentY) / 2;
        const radiusX = Math.abs(currentX - startX) / 2;
        const radiusY = Math.abs(currentY - startY) / 2;
        
        // 用外接矩形表示圆形区域
        x = centerX - radiusX;
        y = centerY - radiusY;
        width = radiusX * 2;
        height = radiusY * 2;
    }
    
    // 确保区域大小合理
    if (width < 30 || height < 30) {
        showStatus('绘制区域太小，请重新绘制', 'warning');
        return;
    }
    
    // 创建location对象
    const location = {
        topLeftCorner: { x: x, y: y },
        topRightCorner: { x: x + width, y: y },
        bottomLeftCorner: { x: x, y: y + height },
        bottomRightCorner: { x: x + width, y: y + height }
    };
    
    // 添加到识别列表
    detectedQRCodes.push({
        data: `手动绘制的${drawingMode === 'rect' ? '矩形' : '圆形'}区域`,
        location: location,
        isManual: true
    });
    
    // 更新显示
    displayQRCodes();
    drawPreview();
    updateReplaceInfo();
    
    showStatus(`已添加手动绘制的${drawingMode === 'rect' ? '矩形' : '圆形'}区域`, 'success');
}

// 设置拖拽上传
function setupDragAndDrop(area, handleFile) {
    area.addEventListener('dragover', (e) => {
        e.preventDefault();
        area.classList.add('dragover');
    });
    
    area.addEventListener('dragleave', () => {
        area.classList.remove('dragover');
    });
    
    area.addEventListener('drop', (e) => {
        e.preventDefault();
        area.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            handleFile(file);
        }
    });
    
    // 添加点击事件支持（点击区域触发文件选择）
    area.addEventListener('click', (e) => {
        // 检查是否点击了label或其子元素
        if (e.target.closest('label[for="imageInput"]')) {
            // label会自动触发input，无需手动处理
            console.log('📁 用户点击label，由label自动触发文件选择');
            return;
        }
        
        // 点击其他区域（如空白处），手动触发input点击
        if (e.target.id !== 'imageInput') {
            const input = area.querySelector('input[type="file"]');
            if (input) {
                console.log('📁 用户点击上传区域（空白处），手动触发文件选择对话框');
                input.click();
            }
        }
    });
}

// 处理原始图片上传
function handleImageUpload(e) {
    const file = e.target.files[0];
    if (file) {
        handleImageFile(file);
    }
}

// 处理原始图片文件
function handleImageFile(file) {
    console.log('\n%c========== 处理图片文件 ==========', 'color: #9C27B0; font-weight: bold; font-size: 14px;');
    console.log('文件名:', file.name);
    console.log('文件大小:', (file.size / 1024).toFixed(2), 'KB');
    console.log('文件类型:', file.type);
    
    const reader = new FileReader();
    reader.onload = (e) => {
        console.log('✓ 文件读取完成');
        originalImage = new Image();
        originalImage.onload = () => {
            console.log('✓ 图片加载完成');
            console.log('图片尺寸:', originalImage.width, 'x', originalImage.height);
            elements.originalImage.src = e.target.result;
            elements.originalImagePreview.classList.remove('hidden');
            elements.scanSection.classList.remove('hidden');
            
            // 重置状态
            console.log('重置状态...');
            resetState();
            console.log('✓ 状态重置完成');
            console.log('======================================\n');
        };
        originalImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// 转换为灰度图
function toGrayscale(imageData, width, height) {
    const data = imageData.data;
    const gray = new Uint8Array(width * height);
    
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // 使用标准灰度转换公式
        gray[i / 4] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    
    return gray;
}

// 自适应二值化（Otsu方法）
function otsuThreshold(gray, width, height) {
    // 计算直方图
    const histogram = new Array(256).fill(0);
    for (let i = 0; i < gray.length; i++) {
        histogram[gray[i]]++;
    }
    
    // 计算总像素数
    const total = width * height;
    
    // Otsu算法找最佳阈值
    let sum = 0;
    for (let i = 0; i < 256; i++) {
        sum += i * histogram[i];
    }
    
    let sumB = 0;
    let wB = 0;
    let wF = 0;
    let maxVariance = 0;
    let threshold = 0;
    
    for (let t = 0; t < 256; t++) {
        wB += histogram[t];
        if (wB === 0) continue;
        
        wF = total - wB;
        if (wF === 0) break;
        
        sumB += t * histogram[t];
        
        const mB = sumB / wB;
        const mF = (sum - sumB) / wF;
        
        const variance = wB * wF * (mB - mF) * (mB - mF);
        
        if (variance > maxVariance) {
            maxVariance = variance;
            threshold = t;
        }
    }
    
    return threshold;
}

// 创建二值化掩码
function createBinaryMask(gray, width, height) {
    const threshold = otsuThreshold(gray, width, height);
    const mask = new Uint8Array(width * height);
    
    for (let i = 0; i < gray.length; i++) {
        // 二维码通常是黑色内容，所以较暗的像素标记为1
        mask[i] = gray[i] < threshold ? 1 : 0;
    }
    
    return mask;
}

// 形态学膨胀操作
function dilate(mask, width, height, iterations = 2) {
    let current = new Uint8Array(mask);
    
    for (let iter = 0; iter < iterations; iter++) {
        const next = new Uint8Array(current);
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const idx = y * width + x;
                
                let hasNeighbor = false;
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const nIdx = (y + dy) * width + (x + dx);
                        if (current[nIdx] === 1) {
                            hasNeighbor = true;
                            break;
                        }
                    }
                    if (hasNeighbor) break;
                }
                
                if (hasNeighbor) {
                    next[idx] = 1;
                }
            }
        }
        
        current = next;
    }
    
    return current;
}

// 形态学腐蚀操作
function erode(mask, width, height, iterations = 2) {
    let current = new Uint8Array(mask);
    
    for (let iter = 0; iter < iterations; iter++) {
        const next = new Uint8Array(current);
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const idx = y * width + x;
                
                let allNeighbors = true;
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const nIdx = (y + dy) * width + (x + dx);
                        if (current[nIdx] === 0) {
                            allNeighbors = false;
                            break;
                        }
                    }
                    if (!allNeighbors) break;
                }
                
                next[idx] = allNeighbors ? 1 : 0;
            }
        }
        
        current = next;
    }
    
    return current;
}

// 连通区域标记
function labelConnectedComponents(mask, width, height) {
    const labels = new Int32Array(width * height);
    let currentLabel = 0;
    
    function floodFill(startX, startY, label) {
        const stack = [[startX, startY]];
        const pixels = [];
        
        while (stack.length > 0) {
            const [x, y] = stack.pop();
            const idx = y * width + x;
            
            if (x < 0 || x >= width || y < 0 || y >= height) continue;
            if (mask[idx] === 0 || labels[idx] !== 0) continue;
            
            labels[idx] = label;
            pixels.push([x, y]);
            
            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
        
        return pixels;
    }
    
    const components = [];
    
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = y * width + x;
            if (mask[idx] === 1 && labels[idx] === 0) {
                currentLabel++;
                const pixels = floodFill(x, y, currentLabel);
                if (pixels.length > 100) {
                    components.push(pixels);
                }
            }
        }
    }
    
    return components;
}

// 从连通区域提取边界框
function getBoundingBox(pixels) {
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    
    for (const [x, y] of pixels) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }
    
    return {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY
    };
}

// 检查边界框是否为方形
function isSquareLike(box) {
    const aspectRatio = box.width / box.height;
    return aspectRatio > 0.8 && aspectRatio < 1.2 && box.width > 50;
}

// 检测边角元素（Corner Pattern）- 寻找相似的结构化图案（异步版本）
async function detectCornerPatterns(imageData, width, height) {
    console.log('[detectCornerPatterns] 开始扫描, 图像尺寸:', width, 'x', height);
    const startTime = performance.now();
    const patterns = [];
    const stepSize = 20; // 增大扫描步长以减少计算量
    const minPatternSize = 15; // 最小图案尺寸
    const maxPatternSize = 100; // 最大图案尺寸
    
    const totalSteps = Math.floor((height - 2 * minPatternSize) / stepSize) * 
                       Math.floor((width - 2 * minPatternSize) / stepSize);
    console.log('[detectCornerPatterns] 预计扫描步数:', totalSteps);
    
    let processedSteps = 0;
    let lastLogTime = performance.now();
    let lastYieldTime = performance.now();
    
    // 扫描图像寻找可能的边角图案
    for (let y = minPatternSize; y < height - minPatternSize; y += stepSize) {
        for (let x = minPatternSize; x < width - minPatternSize; x += stepSize) {
            processedSteps++;
            
            // 每100步让出控制权，允许超时检查
            if (processedSteps % 100 === 0) {
                await new Promise(resolve => setTimeout(resolve, 0));
                
                // 检查是否超过执行时间
                if (performance.now() - startTime > 1800) {
                    console.log(`[detectCornerPatterns] 接近超时，提前退出 (${processedSteps}/${totalSteps})`);
                    break;
                }
            }
            
            // 每1000步或每500ms打印一次进度
            if (processedSteps % 1000 === 0 || performance.now() - lastLogTime > 500) {
                const progress = (processedSteps / totalSteps * 100).toFixed(1);
                console.log(`[detectCornerPatterns] 进度: ${progress}% (${processedSteps}/${totalSteps}), 已找到${patterns.length}个图案`);
                lastLogTime = performance.now();
            }
            
            // 提取局部区域并分析是否为结构化图案
            const patternInfo = analyzeLocalPattern(imageData, width, height, x, y, minPatternSize, maxPatternSize);
            
            if (patternInfo && patternInfo.isStructured) {
                // 检查是否与已找到的图案重复
                const isDuplicate = patterns.some(p => 
                    Math.abs(p.x - x) < p.size * 0.8 && Math.abs(p.y - y) < p.size * 0.8
                );
                
                if (!isDuplicate) {
                    patterns.push({
                        x: x,
                        y: y,
                        size: patternInfo.size,
                        signature: patternInfo.signature // 图案特征签名
                    });
                    console.log(`[detectCornerPatterns] 新图案 #${patterns.length}: 位置(${x}, ${y}), 尺寸${patternInfo.size}`);
                }
            }
        }
        
        // 如果提前退出内层循环，也退出外层循环
        if (performance.now() - startTime > 1800) {
            break;
        }
    }
    
    const totalTime = performance.now() - startTime;
    console.log('[detectCornerPatterns] 扫描完成! 总耗时:', totalTime.toFixed(2), 'ms, 找到', patterns.length, '个图案');
    
    return patterns;
}

// 分析局部图案，判断是否为结构化图案（如二维码定位符）
function analyzeLocalPattern(imageData, width, height, cx, cy, minSize, maxSize) {
    const data = imageData.data;
    
    // 尝试不同尺寸
    for (let size = minSize; size <= maxSize; size += 2) {
        const halfSize = Math.floor(size / 2);
        
        // 确保不超出边界
        if (cx - halfSize < 0 || cx + halfSize >= width || 
            cy - halfSize < 0 || cy + halfSize >= height) {
            continue;
        }
        
        // 提取区域的颜色分布
        const colorMap = new Map();
        let pixelCount = 0;
        
        for (let dy = -halfSize; dy <= halfSize; dy++) {
            for (let dx = -halfSize; dx <= halfSize; dx++) {
                const px = cx + dx;
                const py = cy + dy;
                const idx = (py * width + px) * 4;
                
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];
                
                // 将颜色量化为简单的RGB值（减少颜色种类）
                const qr = Math.round(r / 64) * 64;
                const qg = Math.round(g / 64) * 64;
                const qb = Math.round(b / 64) * 64;
                const colorKey = `${qr},${qg},${qb}`;
                
                colorMap.set(colorKey, (colorMap.get(colorKey) || 0) + 1);
                pixelCount++;
            }
        }
        
        // 检查是否主要由两种颜色组成（类似点阵）
        const sortedColors = Array.from(colorMap.entries()).sort((a, b) => b[1] - a[1]);
        
        if (sortedColors.length >= 2) {
            const topTwo = sortedColors[0][1] + sortedColors[1][1];
            const ratio = topTwo / pixelCount;
            
            // 如果主要两种颜色占比超过70%，认为是结构化图案
            if (ratio > 0.7) {
                // 检查图案内部是否有嵌套结构（通过边缘检测）
                const hasNesting = checkNestingStructure(imageData, width, height, cx, cy, halfSize);
                
                if (hasNesting) {
                    // 创建图案签名（用于后续匹配）
                    const signature = createPatternSignature(imageData, width, height, cx, cy, halfSize);
                    
                    return {
                        isStructured: true,
                        size: size,
                        signature: signature
                    };
                }
            }
        }
    }
    
    return null;
}

// 检查嵌套结构
function checkNestingStructure(imageData, width, height, cx, cy, halfSize) {
    const data = imageData.data;
    
    // 采样同心圆或方框，检查颜色变化
    const samples = [];
    const rings = 3; // 检查3层
    
    for (let ring = 1; ring <= rings; ring++) {
        const r = Math.floor(halfSize * ring / rings);
        let lightCount = 0;
        let darkCount = 0;
        let sampleCount = 0;
        
        // 采样圆周上的点
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
            const px = Math.round(cx + r * Math.cos(angle));
            const py = Math.round(cy + r * Math.sin(angle));
            
            if (px >= 0 && px < width && py >= 0 && py < height) {
                const idx = (py * width + px) * 4;
                const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
                
                if (brightness > 128) {
                    lightCount++;
                } else {
                    darkCount++;
                }
                sampleCount++;
            }
        }
        
        if (sampleCount > 0) {
            samples.push(lightCount > darkCount ? 1 : 0);
        }
    }
    
    // 检查是否有颜色交替（说明有嵌套结构）
    let transitions = 0;
    for (let i = 1; i < samples.length; i++) {
        if (samples[i] !== samples[i - 1]) {
            transitions++;
        }
    }
    
    return transitions >= 1; // 至少有一次颜色变化
}

// 创建图案签名
function createPatternSignature(imageData, width, height, cx, cy, halfSize) {
    const data = imageData.data;
    const gridSize = 5; // 将图案分为5x5网格
    const signature = [];
    
    for (let gy = 0; gy < gridSize; gy++) {
        for (let gx = 0; gx < gridSize; gx++) {
            const startX = cx - halfSize + Math.floor(gx * halfSize * 2 / gridSize);
            const startY = cy - halfSize + Math.floor(gy * halfSize * 2 / gridSize);
            const endX = cx - halfSize + Math.floor((gx + 1) * halfSize * 2 / gridSize);
            const endY = cy - halfSize + Math.floor((gy + 1) * halfSize * 2 / gridSize);
            
            let avgBrightness = 0;
            let count = 0;
            
            for (let py = startY; py < endY; py++) {
                for (let px = startX; px < endX; px++) {
                    if (px >= 0 && px < width && py >= 0 && py < height) {
                        const idx = (py * width + px) * 4;
                        avgBrightness += (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
                        count++;
                    }
                }
            }
            
            signature.push(count > 0 ? (avgBrightness / count > 128 ? 1 : 0) : 0);
        }
    }
    
    return signature;
}

// 从边角图案推断二维码区域
function findQRCodeFromPatterns(patterns, width, height) {
    const qrCodes = [];
    
    // 需要至少3个图案
    if (patterns.length < 3) return qrCodes;
    
    // 尝试所有3个图案的组合
    for (let i = 0; i < patterns.length - 2; i++) {
        for (let j = i + 1; j < patterns.length - 1; j++) {
            for (let k = j + 1; k < patterns.length; k++) {
                const p1 = patterns[i];
                const p2 = patterns[j];
                const p3 = patterns[k];
                
                // 检查三个图案的签名是否相似（说明是同一种边角元素）
                if (arePatternsSignaturesSimilar(p1.signature, p2.signature) &&
                    arePatternsSignaturesSimilar(p2.signature, p3.signature)) {
                    
                    // 检查是否形成合理的布局（左上、右上、左下）
                    const qrRegion = analyzePatternLayout(p1, p2, p3);
                    
                    if (qrRegion) {
                        // 检查区域内是否有点阵结构
                        const hasGridPattern = checkGridPattern(qrRegion, width, height);
                        if (hasGridPattern) {
                            qrCodes.push(qrRegion);
                        }
                    }
                }
            }
        }
    }
    
    return qrCodes;
}

// 检查两个图案签名是否相似
function arePatternsSignaturesSimilar(sig1, sig2) {
    if (!sig1 || !sig2 || sig1.length !== sig2.length) return false;
    
    let matchCount = 0;
    for (let i = 0; i < sig1.length; i++) {
        if (sig1[i] === sig2[i]) matchCount++;
    }
    
    // 相似度超过70%
    return matchCount / sig1.length > 0.7;
}

// 检查区域内是否有点阵结构
function checkGridPattern(region, width, height) {
    // 简化检查：假设有三个相同边角元素的矩形区域就是二维码
    // 实际的点阵检测会很复杂，这里简化处理
    return true;
}

// 分析定位图案布局
function analyzePatternLayout(p1, p2, p3) {
    // 计算三个点之间的距离
    const d12 = Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);
    const d13 = Math.sqrt((p1.x - p3.x) ** 2 + (p1.y - p3.y) ** 2);
    const d23 = Math.sqrt((p2.x - p3.x) ** 2 + (p2.y - p3.y) ** 2);
    
    // 找出最长的边（对角线）和对应的两个点
    let diagonal, third;
    if (d12 >= d13 && d12 >= d23) {
        diagonal = d12;
        // 检查是否形成直角
        if (isRightAngle(p1, p2, p3)) {
            return createQRRegion(p1, p2, p3);
        }
    } else if (d13 >= d12 && d13 >= d23) {
        diagonal = d13;
        if (isRightAngle(p1, p3, p2)) {
            return createQRRegion(p1, p3, p2);
        }
    } else {
        diagonal = d23;
        if (isRightAngle(p2, p3, p1)) {
            return createQRRegion(p2, p3, p1);
        }
    }
    
    return null;
}

// 检查是否形成直角
function isRightAngle(corner, side1, side2) {
    const dx1 = side1.x - corner.x;
    const dy1 = side1.y - corner.y;
    const dx2 = side2.x - corner.x;
    const dy2 = side2.y - corner.y;
    
    // 计算点积
    const dot = dx1 * dx2 + dy1 * dy2;
    const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
    const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
    
    // 夹角余弦值
    const cosAngle = dot / (len1 * len2);
    
    // 接近90度（余弦值接近0）
    return Math.abs(cosAngle) < 0.3;
}

// 创建二维码区域
function createQRRegion(topLeft, topRight, bottomLeft) {
    // 计算第四个角（右下角）
    const bottomRight = {
        x: topRight.x + (bottomLeft.x - topLeft.x),
        y: topRight.y + (bottomLeft.y - topLeft.y)
    };
    
    // 添加一些边距
    const margin = Math.max(topLeft.size, topRight.size, bottomLeft.size) * 0.5;
    
    return {
        topLeftCorner: { x: topLeft.x - margin, y: topLeft.y - margin },
        topRightCorner: { x: topRight.x + margin, y: topRight.y - margin },
        bottomLeftCorner: { x: bottomLeft.x - margin, y: bottomLeft.y + margin },
        bottomRightCorner: { x: bottomRight.x + margin, y: bottomRight.y + margin }
    };
}

// 扫描二维码 - 分层识别策略
async function scanQRCodes() {
    console.log('========== 扫描开始 ==========');
    console.log('时间:', new Date().toISOString());
    
    if (!originalImage) {
        console.log('❌ 错误: 未上传图片');
        showStatus('请先上传图片', 'error');
        return;
    }
    
    console.log('✓ 图片已加载, 尺寸:', originalImage.width, 'x', originalImage.height);
    
    elements.scanBtn.disabled = true;
    detectedQRCodes = [];
    qrReplacements = {};
    
    // 设置canvas尺寸
    console.log('正在设置Canvas...');
    canvas.width = originalImage.width;
    canvas.height = originalImage.height;
    ctx.drawImage(originalImage, 0, 0);
    console.log('✓ Canvas设置完成');
    
    // 获取图像数据
    console.log('正在获取图像数据...');
    const startGetImageData = performance.now();
    originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    console.log('✓ 图像数据获取完成, 耗时:', (performance.now() - startGetImageData).toFixed(2), 'ms');
    
    // 策略1: 基于边角元素和点阵识别（2秒超时）
    console.log('\n---------- 策略1开始 ----------');
    console.log('策略1: 基于边角元素和点阵识别');
    console.log('超时设置: 2000ms');
    showStatus('策略1: 正在识别二维码特征...', 'info');
    
    const strategy1Start = performance.now();
    const strategy1Result = await runWithTimeout(
        () => detectQRCodesStrategy1(originalImageData, canvas.width, canvas.height),
        2000,
        '策略1'
    );
    const strategy1Time = performance.now() - strategy1Start;
    console.log('策略1执行完成, 耗时:', strategy1Time.toFixed(2), 'ms');
    
    if (strategy1Result && strategy1Result.length > 0) {
        console.log('✓ 策略1成功! 识别到', strategy1Result.length, '个二维码');
        detectedQRCodes = strategy1Result;
        finishScan('success', `策略1成功: 识别到 ${detectedQRCodes.length} 个二维码`);
        return;
    } else {
        console.log('✗ 策略1未找到二维码或超时');
    }
    
    // 策略2: 识别彩色边框（红黄黑蓝绿）（2秒超时）
    console.log('\n---------- 策略2开始 ----------');
    console.log('策略2: 识别彩色边框（红黄黑蓝绿）');
    console.log('超时设置: 2000ms');
    showStatus('策略2: 正在识别彩色边框...', 'info');
    
    const strategy2Start = performance.now();
    const strategy2Result = await runWithTimeout(
        () => detectColoredFrames(originalImageData, canvas.width, canvas.height),
        2000,
        '策略2'
    );
    const strategy2Time = performance.now() - strategy2Start;
    console.log('策略2执行完成, 耗时:', strategy2Time.toFixed(2), 'ms');
    
    if (strategy2Result && strategy2Result.length > 0) {
        console.log('✓ 策略2成功! 识别到', strategy2Result.length, '个彩色边框');
        detectedQRCodes = strategy2Result;
        finishScan('success', `策略2成功: 识别到 ${detectedQRCodes.length} 个彩色边框`);
        return;
    } else {
        console.log('✗ 策略2未找到彩色边框或超时');
    }
    
    // 兜底策略: 直接进入手动绘制模式
    console.log('\n---------- 兜底策略触发 ----------');
    console.log('自动识别未找到任何区域，进入手动绘制模式');
    finishScan('warning', '自动识别未找到区域，请使用手动绘制工具标记区域');
    console.log('========== 扫描结束 ==========\n');
}

// 完成扫描的通用处理
function finishScan(statusType, message) {
    elements.scanBtn.disabled = false;
    showStatus(message, statusType);
    elements.resultSection.classList.remove('hidden');
    
    if (detectedQRCodes.length > 0) {
        displayQRCodes();
        drawPreview();
        elements.replaceSection.classList.remove('hidden');
        elements.replaceActionSection.classList.remove('hidden');
        updateReplaceInfo();
    }
}

// 带超时的Promise执行
function runWithTimeout(fn, timeoutMs, strategyName = '未知策略') {
    console.log(`[${strategyName}] 开始执行, 超时限制: ${timeoutMs}ms`);
    
    let timeoutTriggered = false;
    
    return Promise.race([
        new Promise((resolve) => {
            try {
                console.log(`[${strategyName}] 执行函数...`);
                const result = fn();
                if (!timeoutTriggered) {
                    console.log(`[${strategyName}] 函数执行完成`);
                    resolve(result);
                }
            } catch (error) {
                console.error(`[${strategyName}] ❌ 执行错误:`, error);
                console.error('错误堆栈:', error.stack);
                resolve(null);
            }
        }),
        new Promise((resolve) => {
            setTimeout(() => {
                timeoutTriggered = true;
                console.log(`[${strategyName}] ⏱️ 超时触发 (${timeoutMs}ms)`);
                resolve(null);
            }, timeoutMs);
        })
    ]);
}

// 策略1: 基于边角元素和点阵识别
function detectQRCodesStrategy1(imageData, width, height) {
    console.log('[策略1] 开始检测边角元素...');
    const startTime = performance.now();
    const qrCodes = [];
    
    // 检测边角图案（不限定颜色）
    console.log('[策略1] 调用detectCornerPatterns, 图像尺寸:', width, 'x', height);
    const patternStart = performance.now();
    const patterns = detectCornerPatterns(imageData, width, height);
    console.log('[策略1] detectCornerPatterns完成, 耗时:', (performance.now() - patternStart).toFixed(2), 'ms');
    console.log('[策略1] 找到', patterns.length, '个边角图案');
    
    if (patterns.length < 3) {
        console.log('[策略1] 边角图案数量不足3个，识别失败');
        return qrCodes;
    }
    
    // 从边角图案推断二维码区域
    console.log('[策略1] 调用findQRCodeFromPatterns...');
    const regionStart = performance.now();
    const qrRegions = findQRCodeFromPatterns(patterns, width, height);
    console.log('[策略1] findQRCodeFromPatterns完成, 耗时:', (performance.now() - regionStart).toFixed(2), 'ms');
    console.log('[策略1] 推断出', qrRegions.length, '个二维码区域');
    
    for (const region of qrRegions) {
        qrCodes.push({
            data: '二维码区域',
            location: region
        });
    }
    
    console.log('[策略1] 总耗时:', (performance.now() - startTime).toFixed(2), 'ms');
    return qrCodes;
}

// 策略2: 识别彩色边框（红、黄、黑、蓝、绿）
function detectColoredFrames(imageData, width, height) {
    console.log('[策略2] 开始检测彩色边框...');
    const startTime = performance.now();
    const qrCodes = [];
    const data = imageData.data;
    
    // 定义目标颜色（RGB范围）
    const targetColors = [
        { name: '红色', r: [200, 255], g: [0, 100], b: [0, 100] },
        { name: '黄色', r: [200, 255], g: [200, 255], b: [0, 100] },
        { name: '黑色', r: [0, 50], g: [0, 50], b: [0, 50] },
        { name: '蓝色', r: [0, 100], g: [0, 150], b: [150, 255] },
        { name: '绿色', r: [0, 100], g: [150, 255], b: [0, 150] }
    ];
    
    console.log('[策略2] 将检测', targetColors.length, '种颜色:', targetColors.map(c => c.name).join(', '));
    
    // 为每种颜色创建掩码
    targetColors.forEach((color, colorIndex) => {
        console.log(`\n[策略2] 处理颜色 ${colorIndex + 1}/${targetColors.length}: ${color.name}`);
        const colorStart = performance.now();
        
        const mask = new Uint8Array(width * height);
        
        // 检测目标颜色
        console.log(`[策略2-${color.name}] 创建颜色掩码...`);
        const maskStart = performance.now();
        let matchedPixels = 0;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            
            if (r >= color.r[0] && r <= color.r[1] &&
                g >= color.g[0] && g <= color.g[1] &&
                b >= color.b[0] && b <= color.b[1]) {
                mask[i / 4] = 1;
                matchedPixels++;
            }
        }
        console.log(`[策略2-${color.name}] 掩码创建完成, 耗时:`, (performance.now() - maskStart).toFixed(2), 'ms, 匹配像素:', matchedPixels);
        
        if (matchedPixels === 0) {
            console.log(`[策略2-${color.name}] 未找到匹配像素，跳过此颜色`);
            return;
        }
        
        // 形态学处理
        console.log(`[策略2-${color.name}] 形态学膨胀...`);
        const dilateStart = performance.now();
        const dilated = dilate(mask, width, height, 2);
        console.log(`[策略2-${color.name}] 膨胀完成, 耗时:`, (performance.now() - dilateStart).toFixed(2), 'ms');
        
        console.log(`[策略2-${color.name}] 形态学腐蚀...`);
        const erodeStart = performance.now();
        const eroded = erode(dilated, width, height, 2);
        console.log(`[策略2-${color.name}] 腐蚀完成, 耗时:`, (performance.now() - erodeStart).toFixed(2), 'ms');
        
        // 连通区域分析
        console.log(`[策略2-${color.name}] 连通区域标记...`);
        const labelStart = performance.now();
        const components = labelConnectedComponents(eroded, width, height);
        console.log(`[策略2-${color.name}] 连通区域标记完成, 耗时:`, (performance.now() - labelStart).toFixed(2), 'ms, 找到', components.length, '个区域');
        
        for (const pixels of components) {
            const box = getBoundingBox(pixels);
            
            if (isSquareLike(box)) {
                const location = {
                    topLeftCorner: { x: box.x, y: box.y },
                    topRightCorner: { x: box.x + box.width, y: box.y },
                    bottomLeftCorner: { x: box.x, y: box.y + box.height },
                    bottomRightCorner: { x: box.x + box.width, y: box.y + box.height }
                };
                
                // 检查是否已存在相似区域
                const isDuplicate = qrCodes.some(qr => {
                    const existingBox = getQRBounds(qr.location);
                    return Math.abs(existingBox.x - box.x) < 20 &&
                           Math.abs(existingBox.y - box.y) < 20;
                });
                
                if (!isDuplicate) {
                    qrCodes.push({
                        data: `${color.name}边框区域`,
                        location: location
                    });
                    console.log(`[策略2-${color.name}] 新增二维码区域: 位置(${box.x}, ${box.y}), 尺寸${box.width}x${box.height}`);
                }
            }
        }
        
        console.log(`[策略2-${color.name}] 处理完成, 耗时:`, (performance.now() - colorStart).toFixed(2), 'ms');
    });
    
    const totalTime = performance.now() - startTime;
    console.log('[策略2] 所有颜色处理完成! 总耗时:', totalTime.toFixed(2), 'ms, 找到', qrCodes.length, '个区域');
    
    return qrCodes;
}

// 绘制预览图
function drawPreview() {
    previewCanvas.width = canvas.width;
    previewCanvas.height = canvas.height;
    previewCtx.drawImage(canvas, 0, 0);
    
    // 清除之前的闪烁定时器
    if (blinkInterval) {
        clearInterval(blinkInterval);
        blinkInterval = null;
    }
    
    // 绘制所有二维码边框
    const drawBorders = () => {
        previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        previewCtx.drawImage(canvas, 0, 0);
        
        detectedQRCodes.forEach((qr, index) => {
            const bounds = getQRBounds(qr.location);
            
            // 绘制边框 - 高亮时使用红色加粗，并根据blinkState切换颜色
            if (index === activeQRIndex) {
                previewCtx.strokeStyle = blinkState === 0 ? '#f44336' : '#4CAF50';
                previewCtx.lineWidth = 6;
                previewCtx.shadowBlur = 10;
                previewCtx.shadowColor = blinkState === 0 ? 'rgba(244, 67, 54, 0.5)' : 'rgba(76, 175, 80, 0.5)';
            } else {
                previewCtx.strokeStyle = '#2196F3';
                previewCtx.lineWidth = 2;
                previewCtx.shadowBlur = 0;
            }
            
            previewCtx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
            
            // 重置阴影
            previewCtx.shadowBlur = 0;
            
            // 绘制编号
            previewCtx.fillStyle = index === activeQRIndex ? 
                (blinkState === 0 ? '#f44336' : '#4CAF50') : '#2196F3';
            previewCtx.font = 'bold 24px Arial';
            previewCtx.fillText(`#${index + 1}`, bounds.x + 10, bounds.y + 30);
        });
    };
    
    // 首次绘制
    drawBorders();
    
    // 如果有高亮项，启动闪烁动画
    if (activeQRIndex !== -1) {
        blinkInterval = setInterval(() => {
            blinkState = 1 - blinkState; // 切换状态
            drawBorders();
        }, 500); // 每500ms切换一次颜色
    }
}

// 显示识别到的二维码列表
function displayQRCodes() {
    elements.qrCodeList.innerHTML = '';
    elements.qrCount.textContent = detectedQRCodes.length;
    
    detectedQRCodes.forEach((qr, index) => {
        const qrItem = document.createElement('div');
        qrItem.className = 'qr-item';
        qrItem.dataset.index = index;
        
        // 编号
        const numberDiv = document.createElement('div');
        numberDiv.className = 'qr-item-number';
        numberDiv.textContent = index + 1;
        
        // 预览图
        const previewDiv = document.createElement('div');
        previewDiv.className = 'qr-item-preview';
        
        const previewCanvas = document.createElement('canvas');
        const previewCtx = previewCanvas.getContext('2d');
        
        const bounds = getQRBounds(qr.location);
        const padding = 10;
        
        previewCanvas.width = bounds.width + padding * 2;
        previewCanvas.height = bounds.height + padding * 2;
        
        previewCtx.drawImage(
            canvas,
            bounds.x - padding,
            bounds.y - padding,
            bounds.width + padding * 2,
            bounds.height + padding * 2,
            0,
            0,
            previewCanvas.width,
            previewCanvas.height
        );
        
        previewDiv.appendChild(previewCanvas);
        
        // 信息
        const infoDiv = document.createElement('div');
        infoDiv.className = 'qr-item-info';
        
        const locationDiv = document.createElement('div');
        locationDiv.className = 'qr-item-location';
        locationDiv.textContent = `位置: (${Math.round(bounds.x)}, ${Math.round(bounds.y)})`;
        
        const sizeDiv = document.createElement('div');
        sizeDiv.className = 'qr-item-size';
        sizeDiv.textContent = `尺寸: ${Math.round(bounds.width)} × ${Math.round(bounds.height)}`;
        
        const statusDiv = document.createElement('div');
        statusDiv.className = 'qr-item-status';
        statusDiv.id = `status-${index}`;
        statusDiv.textContent = qr.isManual ? '🎨 手动绘制' : '';
        
        infoDiv.appendChild(locationDiv);
        infoDiv.appendChild(sizeDiv);
        infoDiv.appendChild(statusDiv);
        
        // 操作按钮
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'qr-item-actions';
        
        // 上传按钮
        const uploadDiv = document.createElement('div');
        uploadDiv.className = 'qr-item-upload';
        uploadDiv.id = `upload-${index}`;
        
        const uploadInput = document.createElement('input');
        uploadInput.type = 'file';
        uploadInput.accept = 'image/*';
        uploadInput.id = `upload-input-${index}`;
        uploadInput.addEventListener('change', (e) => handleQRReplacement(e, index));
        
        const uploadLabel = document.createElement('label');
        uploadLabel.htmlFor = `upload-input-${index}`;
        uploadLabel.textContent = '上传替换图片';
        
        uploadDiv.appendChild(uploadInput);
        uploadDiv.appendChild(uploadLabel);
        
        // 删除按钮
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'qr-item-delete';
        deleteBtn.textContent = '删除';
        deleteBtn.addEventListener('click', () => deleteQRCode(index));
        
        actionsDiv.appendChild(uploadDiv);
        actionsDiv.appendChild(deleteBtn);
        
        // 创建 header 容器
        const headerDiv = document.createElement('div');
        headerDiv.className = 'qr-item-header';
        headerDiv.appendChild(numberDiv);
        headerDiv.appendChild(infoDiv);
        
        // 组装
        qrItem.appendChild(headerDiv);
        qrItem.appendChild(previewDiv);
        qrItem.appendChild(actionsDiv);
        
        // 点击高亮
        qrItem.addEventListener('click', (e) => {
            if (!e.target.closest('.qr-item-actions')) {
                highlightQRCode(index);
            }
        });
        
        elements.qrCodeList.appendChild(qrItem);
    });
}

// 高亮显示二维码
function highlightQRCode(index) {
    activeQRIndex = index;
    blinkState = 0; // 重置闪烁状态
    
    // 更新列表项样式
    document.querySelectorAll('.qr-item').forEach((item, i) => {
        if (i === index) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    // 重新绘制预览
    drawPreview();
}

// 处理二维码替换图片上传
function handleQRReplacement(e, index) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
            qrReplacements[index] = img;
            
            // 更新UI
            const uploadDiv = document.getElementById(`upload-${index}`);
            uploadDiv.classList.add('uploaded');
            
            const statusDiv = document.getElementById(`status-${index}`);
            const currentText = statusDiv.textContent;
            statusDiv.textContent = currentText ? currentText + ' ✓ 已上传替换图片' : '✓ 已上传替换图片';
            
            updateReplaceInfo();
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
}

// 删除二维码
function deleteQRCode(index) {
    detectedQRCodes.splice(index, 1);
    delete qrReplacements[index];
    
    // 重新编号replacements
    const newReplacements = {};
    Object.keys(qrReplacements).forEach(key => {
        const oldIndex = parseInt(key);
        if (oldIndex > index) {
            newReplacements[oldIndex - 1] = qrReplacements[oldIndex];
        } else if (oldIndex < index) {
            newReplacements[oldIndex] = qrReplacements[oldIndex];
        }
    });
    qrReplacements = newReplacements;
    
    if (activeQRIndex === index) {
        activeQRIndex = -1;
    } else if (activeQRIndex > index) {
        activeQRIndex--;
    }
    
    displayQRCodes();
    drawPreview();
    updateReplaceInfo();
    
    if (detectedQRCodes.length === 0) {
        elements.replaceSection.classList.add('hidden');
        elements.replaceActionSection.classList.add('hidden');
        showStatus('所有二维码已删除，您可以使用绘制工具手动标记区域', 'info');
    }
}

// 更新替换信息
function updateReplaceInfo() {
    const configuredCount = Object.keys(qrReplacements).length;
    const totalCount = detectedQRCodes.length;
    
    if (totalCount === 0) {
        elements.replaceSection.classList.add('hidden');
        elements.replaceActionSection.classList.add('hidden');
        return;
    }
    
    elements.replaceSection.classList.remove('hidden');
    elements.replaceActionSection.classList.remove('hidden');
    
    if (configuredCount === 0) {
        elements.replaceInfo.textContent = `还未配置任何替换图片（共 ${totalCount} 个区域）`;
        elements.replaceBtn.disabled = true;
    } else {
        elements.replaceInfo.textContent = `已配置 ${configuredCount} / ${totalCount} 个区域的替换图片`;
        elements.replaceBtn.disabled = false;
    }
}

// 获取二维码边界
function getQRBounds(location) {
    const xs = [
        location.topLeftCorner.x,
        location.topRightCorner.x,
        location.bottomLeftCorner.x,
        location.bottomRightCorner.x
    ];
    const ys = [
        location.topLeftCorner.y,
        location.topRightCorner.y,
        location.bottomLeftCorner.y,
        location.bottomRightCorner.y
    ];
    
    return {
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys)
    };
}

// 替换二维码
function replaceQRCodes() {
    if (Object.keys(qrReplacements).length === 0) {
        showStatus('请至少为一个区域上传替换图片', 'error');
        return;
    }
    
    // 重新绘制原始图片
    ctx.putImageData(originalImageData, 0, 0);
    
    let replacedCount = 0;
    
    // 替换每个已配置的二维码
    detectedQRCodes.forEach((qr, index) => {
        if (qrReplacements[index]) {
            const bounds = getQRBounds(qr.location);
            
            // 绘制替换图片
            ctx.drawImage(
                qrReplacements[index],
                bounds.x,
                bounds.y,
                bounds.width,
                bounds.height
            );
            
            replacedCount++;
        }
    });
    
    // 显示结果
    elements.resultImage.src = canvas.toDataURL();
    elements.outputSection.classList.remove('hidden');
    
    showStatus(`已成功替换 ${replacedCount} 个区域`, 'success');
    
    // 滚动到结果区域
    elements.outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// 下载结果
function downloadResult() {
    const link = document.createElement('a');
    link.download = 'qr-replaced-' + Date.now() + '.png';
    link.href = canvas.toDataURL();
    link.click();
}

// 显示状态消息
function showStatus(message, type = 'info') {
    elements.scanStatus.textContent = message;
    elements.scanStatus.className = `status-message ${type}`;
    elements.scanStatus.style.display = 'block';
}

// 重置状态
function resetState() {
    detectedQRCodes = [];
    qrReplacements = {};
    activeQRIndex = -1;
    drawingMode = null;
    isDrawing = false;
    
    // 清除闪烁定时器
    if (blinkInterval) {
        clearInterval(blinkInterval);
        blinkInterval = null;
    }
    
    // 重置绘制工具UI
    elements.rectTool.classList.remove('active');
    elements.circleTool.classList.remove('active');
    elements.clearDrawing.style.display = 'none';
    elements.drawHint.textContent = '';
    
    elements.resultSection.classList.add('hidden');
    elements.replaceSection.classList.add('hidden');
    elements.replaceActionSection.classList.add('hidden');
    elements.outputSection.classList.add('hidden');
    elements.scanStatus.textContent = '';
}
