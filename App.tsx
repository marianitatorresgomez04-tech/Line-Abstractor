import React, { useState, useRef, useEffect, useCallback } from 'react';
import { debounce } from 'lodash-es';

// Helper function to create a downloadable file
const downloadFile = (filename: string, content: string, mimeType: string) => {
    const element = document.createElement('a');
    element.setAttribute('href', `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`);
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
};

const ControlSlider = ({ label, value, onChange, min, max, step, unit = '' }) => (
    <div className="flex flex-col space-y-2">
        <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-gray-400">{label}</label>
            <span className="text-sm font-mono bg-gray-700 px-2 py-0.5 rounded">{value}{unit}</span>
        </div>
        <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={onChange}
            className="w-full"
            aria-label={label}
        />
    </div>
);

const StyleSelector = ({ selectedStyle, onChange }) => {
    const styles = ['Vertical', 'Horizontal', 'Dots', 'Diagonal'];
    return (
        <div className="flex flex-col space-y-2">
            <label className="text-sm font-medium text-gray-400">Style</label>
            <div className="grid grid-cols-2 gap-2">
                {styles.map(style => (
                    <button
                        key={style}
                        onClick={() => onChange(style.toLowerCase())}
                        className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                            selectedStyle === style.toLowerCase()
                                ? 'bg-indigo-600 text-white font-semibold'
                                : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                        }`}
                    >
                        {style}
                    </button>
                ))}
            </div>
        </div>
    );
};


export default function App() {
    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [lineThickness, setLineThickness] = useState(4);
    const [lineDensity, setLineDensity] = useState(8);
    const [contrast, setContrast] = useState(2);
    const [lengthVariation, setLengthVariation] = useState(10);
    const [isProcessing, setIsProcessing] = useState(false);
    const [renderStyle, setRenderStyle] = useState('vertical'); // 'vertical', 'horizontal', 'dots', 'diagonal'

    // Cropping state
    const [isCropping, setIsCropping] = useState(false);
    const [cropRect, setCropRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
    const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);

    const originalCanvasRef = useRef<HTMLCanvasElement>(null);
    const artworkCanvasRef = useRef<HTMLCanvasElement>(null);
    const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const originalImageRef = useRef<HTMLImageElement | null>(null);

    const drawArtwork = useCallback(() => {
        if (!imageSrc || !artworkCanvasRef.current || !hiddenCanvasRef.current) return;
        setIsProcessing(true);

        const artworkCanvas = artworkCanvasRef.current;
        const hiddenCanvas = hiddenCanvasRef.current;
        const artCtx = artworkCanvas.getContext('2d', { willReadFrequently: true });
        const hiddenCtx = hiddenCanvas.getContext('2d', { willReadFrequently: true });


        if (!artCtx || !hiddenCtx) return;

        const { width, height } = artworkCanvas;
        const imageData = hiddenCtx.getImageData(0, 0, width, height);
        const data = imageData.data;

        // Clear artwork canvas
        artCtx.fillStyle = 'white';
        artCtx.fillRect(0, 0, width, height);
        artCtx.fillStyle = 'black';
        artCtx.strokeStyle = 'black';

        const density = Math.max(1, lineDensity);

        const getAvgBrightness = (startX, startY, blockWidth, blockHeight) => {
            let totalBrightness = 0;
            let pixelCount = 0;
            const endY = Math.min(startY + blockHeight, height);
            const endX = Math.min(startX + blockWidth, width);

            for (let y = startY; y < endY; y++) {
                for (let x = startX; x < endX; x++) {
                    const i = (y * width + x) * 4;
                    totalBrightness += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
                    pixelCount++;
                }
            }
            return pixelCount > 0 ? totalBrightness / pixelCount : 0;
        };
        
        const getThickness = (avgBrightness) => {
            let contrastedBrightness = (avgBrightness / 255 - 0.5) * contrast + 0.5;
            contrastedBrightness = Math.max(0, Math.min(1, contrastedBrightness));
            return (1 - contrastedBrightness) * lineThickness;
        };


        switch (renderStyle) {
            case 'vertical':
                for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const thickness = getThickness(avgBrightness);
                        if (thickness > 0.1) {
                            const variation = Math.random() * lengthVariation * (density / 200);
                            const segmentHeight = Math.max(0, density - variation);
                            const startY = y + (density - segmentHeight) / 2;
                            const centerX = x + density / 2;
                            artCtx.fillRect(centerX - thickness / 2, startY, thickness, segmentHeight);
                        }
                    }
                }
                break;
            case 'horizontal':
                 for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const thickness = getThickness(avgBrightness);
                        if (thickness > 0.1) {
                            const variation = Math.random() * lengthVariation * (density / 200);
                            const segmentWidth = Math.max(0, density - variation);
                            const startX = x + (density - segmentWidth) / 2;
                            const centerY = y + density / 2;
                            artCtx.fillRect(startX, centerY - thickness / 2, segmentWidth, thickness);
                        }
                    }
                }
                break;
            case 'dots':
                for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const radius = getThickness(avgBrightness) * 2; // Make dots more prominent
                        if (radius > 0.2) {
                            artCtx.beginPath();
                            artCtx.arc(x + density / 2, y + density / 2, radius, 0, Math.PI * 2);
                            artCtx.fill();
                        }
                    }
                }
                break;
            case 'diagonal':
                artCtx.lineCap = 'round';
                 for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const thickness = getThickness(avgBrightness);
                        if (thickness > 0.1) {
                            artCtx.lineWidth = thickness;
                            const variation = lengthVariation > 0 ? (Math.random() - 0.5) * lengthVariation : 0;
                            const lineLength = density * 0.7 + variation;
                            artCtx.beginPath();
                            artCtx.moveTo(x + (density - lineLength) / 2, y + (density - lineLength) / 2);
                            artCtx.lineTo(x + (density + lineLength) / 2, y + (density + lineLength) / 2);
                            artCtx.stroke();
                        }
                    }
                }
                break;
        }

        setIsProcessing(false);
    }, [imageSrc, lineThickness, lineDensity, contrast, lengthVariation, renderStyle]);

    const debouncedDrawArtwork = useCallback(debounce(drawArtwork, 150), [drawArtwork]);

    // Effect to load image and trigger initial draw
    useEffect(() => {
        if (!imageSrc) return;
        
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.src = imageSrc;
        
        img.onload = () => {
            originalImageRef.current = img;
            const originalCanvas = originalCanvasRef.current;
            const hiddenCanvas = hiddenCanvasRef.current;
            const artworkCanvas = artworkCanvasRef.current;

            const canvasWidth = 600;
            const aspectRatio = img.height / img.width;
            const canvasHeight = canvasWidth * aspectRatio;

            [originalCanvas, hiddenCanvas, artworkCanvas].forEach(canvas => {
                if(canvas) {
                    canvas.width = canvasWidth;
                    canvas.height = canvasHeight;
                }
            });

            const origCtx = originalCanvas?.getContext('2d');
            if (origCtx) {
                origCtx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
            }
            
            const hiddenCtx = hiddenCanvas?.getContext('2d');
            if (hiddenCtx) {
                hiddenCtx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
            }
            
            drawArtwork();
            setIsCropping(false);
            setCropRect({ x: 0, y: 0, width: 0, height: 0 });
        };
    }, [imageSrc, drawArtwork]);
    
    // Effect for real-time slider updates
    useEffect(() => {
        if (isCropping) return;
        debouncedDrawArtwork();
        return debouncedDrawArtwork.cancel;
    }, [lineThickness, lineDensity, contrast, lengthVariation, renderStyle, debouncedDrawArtwork, isCropping]);

    // Effect for drawing crop overlay
    useEffect(() => {
        if (!originalImageRef.current || !originalCanvasRef.current) return;
        const canvas = originalCanvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Redraw base image
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(originalImageRef.current, 0, 0, canvas.width, canvas.height);

        if (isCropping && (cropRect.width > 0 || cropRect.height > 0)) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.clearRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 2;
            ctx.strokeRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
        }

    }, [isCropping, cropRect]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                setImageSrc(event.target?.result as string);
            };
            reader.readAsDataURL(file);
        }
    };
    
    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleDownloadPNG = () => {
        const canvas = artworkCanvasRef.current;
        if (canvas) {
            const link = document.createElement('a');
            link.download = `artwork-${renderStyle}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        }
    };
    
    const handleDownloadSVG = () => {
        const canvas = hiddenCanvasRef.current;
        if (!canvas) return;
        
        const { width, height } = canvas;
        const hiddenCtx = canvas.getContext('2d', { willReadFrequently: true });
        if (!hiddenCtx) return;
        
        const imageData = hiddenCtx.getImageData(0, 0, width, height);
        const data = imageData.data;
        
        let svgElements = '';
        const density = Math.max(1, lineDensity);

        const getAvgBrightness = (startX, startY, blockWidth, blockHeight) => {
            let totalBrightness = 0; let pixelCount = 0;
            const endY = Math.min(startY + blockHeight, height);
            const endX = Math.min(startX + blockWidth, width);
            for (let y = startY; y < endY; y++) {
                for (let x = startX; x < endX; x++) {
                    const i = (y * width + x) * 4;
                    totalBrightness += (data[i] * 0.299 + data[i+1] * 0.587 + data[i+2] * 0.114);
                    pixelCount++;
                }
            }
            return pixelCount > 0 ? totalBrightness / pixelCount : 0;
        };

        const getThickness = (avgBrightness) => {
            let contrastedBrightness = (avgBrightness / 255 - 0.5) * contrast + 0.5;
            contrastedBrightness = Math.max(0, Math.min(1, contrastedBrightness));
            return (1 - contrastedBrightness) * lineThickness;
        };

        switch (renderStyle) {
            case 'vertical':
                for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const thickness = getThickness(avgBrightness);
                        if (thickness > 0.1) {
                            const variation = Math.random() * lengthVariation * (density / 200);
                            const segmentHeight = Math.max(0, density - variation);
                            const startY = y + (density - segmentHeight) / 2;
                            const centerX = x + density / 2;
                            svgElements += `<rect x="${centerX - thickness / 2}" y="${startY}" width="${thickness}" height="${segmentHeight}" fill="black" />\n`;
                        }
                    }
                }
                break;
            case 'horizontal':
                 for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const thickness = getThickness(avgBrightness);
                        if (thickness > 0.1) {
                            const variation = Math.random() * lengthVariation * (density / 200);
                            const segmentWidth = Math.max(0, density - variation);
                            const startX = x + (density - segmentWidth) / 2;
                            const centerY = y + density / 2;
                            svgElements += `<rect x="${startX}" y="${centerY - thickness / 2}" width="${segmentWidth}" height="${thickness}" fill="black" />\n`;
                        }
                    }
                }
                break;
            case 'dots':
                for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const radius = getThickness(avgBrightness) * 2;
                        if (radius > 0.2) {
                            svgElements += `<circle cx="${x + density / 2}" cy="${y + density / 2}" r="${radius}" fill="black" />\n`;
                        }
                    }
                }
                break;
            case 'diagonal':
                for (let y = 0; y < height; y += density) {
                    for (let x = 0; x < width; x += density) {
                        const avgBrightness = getAvgBrightness(x, y, density, density);
                        const thickness = getThickness(avgBrightness);
                        if (thickness > 0.1) {
                            const variation = lengthVariation > 0 ? (Math.random() - 0.5) * lengthVariation : 0;
                            const lineLength = density * 0.7 + variation;
                            const x1 = x + (density - lineLength) / 2;
                            const y1 = y + (density - lineLength) / 2;
                            const x2 = x + (density + lineLength) / 2;
                            const y2 = y + (density + lineLength) / 2;
                            svgElements += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="black" stroke-width="${thickness}" stroke-linecap="round" />\n`;
                        }
                    }
                }
                break;
        }
        
        const svgContent = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
<rect width="100%" height="100%" fill="white"/>
${svgElements}
</svg>`;
        
        downloadFile(`artwork-${renderStyle}.svg`, svgContent, 'image/svg+xml');
    };

    // --- Cropping Handlers ---
    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isCropping) return;
        const canvas = originalCanvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);
        setStartPoint({ x, y });
        setCropRect({ x, y, width: 0, height: 0 });
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isCropping || !startPoint) return;
        const canvas = originalCanvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const currentX = (e.clientX - rect.left) * (canvas.width / rect.width);
        const currentY = (e.clientY - rect.top) * (canvas.height / rect.height);
        
        const newRect = {
            x: Math.min(startPoint.x, currentX),
            y: Math.min(startPoint.y, currentY),
            width: Math.abs(currentX - startPoint.x),
            height: Math.abs(currentY - startPoint.y),
        };
        setCropRect(newRect);
    };

    const handleMouseUp = () => {
        if (!isCropping) return;
        setStartPoint(null);
    };

    const handleCancelCrop = () => {
        setIsCropping(false);
        setCropRect({ x: 0, y: 0, width: 0, height: 0 });
    };

    const handleApplyCrop = () => {
        if (!originalImageRef.current || cropRect.width === 0 || cropRect.height === 0) {
            handleCancelCrop();
            return;
        }
        
        const img = originalImageRef.current;
        const tempCanvas = document.createElement('canvas');
        
        // Scale crop rectangle from canvas resolution to original image resolution
        const scaleX = img.naturalWidth / originalCanvasRef.current!.width;
        const scaleY = img.naturalHeight / originalCanvasRef.current!.height;
        
        const sourceX = cropRect.x * scaleX;
        const sourceY = cropRect.y * scaleY;
        const sourceWidth = cropRect.width * scaleX;
        const sourceHeight = cropRect.height * scaleY;

        tempCanvas.width = sourceWidth;
        tempCanvas.height = sourceHeight;
        const tempCtx = tempCanvas.getContext('2d');

        if (tempCtx) {
            tempCtx.drawImage(
                img,
                sourceX, sourceY, sourceWidth, sourceHeight,
                0, 0, sourceWidth, sourceHeight
            );
            setImageSrc(tempCanvas.toDataURL('image/png'));
        }
        handleCancelCrop();
    };


    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4 lg:p-8">
            <header className="w-full max-w-6xl text-center mb-8">
                <h1 className="text-4xl lg:text-5xl font-bold tracking-tighter">Artistic Abstractor</h1>
                <p className="text-gray-400 mt-2">Upload an image to transform it into abstract art.</p>
            </header>

            <main className="w-full max-w-6xl flex flex-col items-center gap-8">
                <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="flex flex-col items-center">
                        <h3 className="text-lg font-semibold mb-2 text-gray-400">Original</h3>
                        <div className="w-full bg-gray-800 rounded-lg overflow-hidden shadow-md flex items-center justify-center p-2">
                            {imageSrc ? (
                                <canvas 
                                    ref={originalCanvasRef} 
                                    className="max-w-full h-auto rounded"
                                    onMouseDown={handleMouseDown}
                                    onMouseMove={handleMouseMove}
                                    onMouseUp={handleMouseUp}
                                    onMouseLeave={handleMouseUp}
                                    style={{ cursor: isCropping ? 'crosshair' : 'default' }}
                                />
                            ) : <div className="text-gray-500 w-full h-full min-h-[300px] flex items-center justify-center">Upload an image</div>}
                        </div>
                    </div>
                    <div className="flex flex-col items-center">
                        <h3 className="text-lg font-semibold mb-2 text-gray-400">Artwork</h3>
                        <div className="w-full bg-gray-800 rounded-lg overflow-hidden shadow-md flex items-center justify-center relative p-2">
                            {isProcessing && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><span className="text-white">Processing...</span></div>}
                             {imageSrc ? (
                                <canvas ref={artworkCanvasRef} className="max-w-full h-auto rounded"></canvas>
                            ) : <div className="text-gray-500 w-full h-full min-h-[300px] flex items-center justify-center">Your art will appear here</div>}
                            <canvas ref={hiddenCanvasRef} className="hidden"></canvas>
                        </div>
                    </div>
                </div>

                <div className="w-full max-w-4xl bg-gray-800/50 p-6 rounded-lg shadow-lg flex flex-col items-center gap-6">
                    {/* --- ACTIONS & CROP CONTROLS --- */}
                    <div className="w-full flex flex-col items-center gap-4">
                        <div className="flex flex-wrap justify-center gap-3">
                            <button onClick={handleUploadClick} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 px-4 rounded-md transition-colors">
                                Upload Image
                            </button>
                            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/png, image/jpeg, image/svg+xml" className="hidden" />

                            {imageSrc && (
                                <>
                                    <button onClick={() => setIsCropping(!isCropping)} className={`font-bold py-2 px-4 rounded-md transition-colors ${isCropping ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-blue-600 hover:bg-blue-500 text-white'}`}>
                                        {isCropping ? 'Cancel Crop' : 'Crop Image'}
                                    </button>
                                    {isCropping ? (
                                        <button onClick={handleApplyCrop} className="bg-green-600 hover:bg-green-500 text-white font-bold py-2 px-4 rounded-md transition-colors">
                                            Apply Crop
                                        </button>
                                    ) : (
                                        <>
                                            <button onClick={handleDownloadPNG} className="bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-md transition-colors">
                                                Download PNG
                                            </button>
                                            <button onClick={handleDownloadSVG} className="bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-md transition-colors">
                                                Download SVG
                                            </button>
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                        {isCropping && (
                            <div className='text-center text-gray-400 p-2 bg-gray-900/50 rounded-md'>
                                Click and drag on the original image to select an area.
                            </div>
                        )}
                    </div>
                    
                    {/* --- PARAMETER CONTROLS --- */}
                    {imageSrc && !isCropping && (
                        <div className="w-full border-t border-gray-700 pt-6">
                            <h2 className="text-xl font-semibold text-center mb-6">Parameters</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                                <StyleSelector selectedStyle={renderStyle} onChange={setRenderStyle} />
                                <ControlSlider label="Thickness / Size" value={lineThickness} onChange={e => setLineThickness(Number(e.target.value))} min={1} max={30} step={1} unit="px" />
                                <ControlSlider label="Density" value={lineDensity} onChange={e => setLineDensity(Number(e.target.value))} min={1} max={40} step={1} />
                                <ControlSlider label="Contrast" value={contrast} onChange={e => setContrast(Number(e.target.value))} min={1} max={10} step={0.1} />
                                <ControlSlider label="Variation" value={lengthVariation} onChange={e => setLengthVariation(Number(e.target.value))} min={0} max={200} step={1} unit="px" />
                            </div>
                        </div>
                    )}
                </div>
            </main>
             <footer className="w-full max-w-6xl text-center mt-8 py-4 border-t border-gray-800">
                <p className="text-sm text-gray-500">
                    <a 
                        href="https://www.linkedin.com/in/mariana-torres-gomez-a881692a2/" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="hover:text-gray-300 transition-colors"
                    >
                        Conoce más sobre mí
                    </a>
                </p>
            </footer>
        </div>
    );
}
