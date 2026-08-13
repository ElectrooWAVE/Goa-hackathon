document.addEventListener('DOMContentLoaded', () => {
    // Views
    const viewHome = document.getElementById('view-home');
    const viewCreate = document.getElementById('view-create');
    const viewResult = document.getElementById('view-result');

    // Navigation
    const navHome = document.getElementById('nav-home');
    const btnCreatePass = document.getElementById('btn-create-pass');
    
    // Form Elements
    const photoDropzone = document.getElementById('photo-dropzone');
    const dropzonePlaceholder = document.getElementById('dropzone-placeholder');
    const photoPreview = document.getElementById('photo-preview');
    const photoInput = document.getElementById('photo-input');
    const errorMessage = document.getElementById('error-message');
    
    const inputName = document.getElementById('input-name');
    const inputRole = document.getElementById('input-role');
    const btnGenerate = document.getElementById('btn-generate');
    
    // Result Elements
    const canvas = document.getElementById('pass-canvas');
    const ctx = canvas.getContext('2d');
    const sourceFrame = document.getElementById('source-frame');
    
    const btnDownload = document.getElementById('btn-download');
    const btnShare = document.getElementById('btn-share');
    const btnReset = document.getElementById('btn-reset');
    
    // Global Header
    const mainHeader = document.getElementById('main-header');

    let uploadedImageObj = null;

    // View Switching Logic
    function switchView(viewElement) {
        viewHome.classList.remove('active');
        viewCreate.classList.remove('active');
        viewResult.classList.remove('active');
        viewElement.classList.add('active');
        window.scrollTo(0, 0);
        
        if (viewElement === viewHome) {
            mainHeader.classList.add('hidden');
        } else {
            mainHeader.classList.remove('hidden');
        }
    }

    navHome.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(viewHome);
    });

    btnCreatePass.addEventListener('click', () => {
        switchView(viewCreate);
    });

    btnReset.addEventListener('click', () => {
        switchView(viewCreate);
    });

    // File Upload Logic
    photoDropzone.addEventListener('click', () => {
        photoInput.click();
    });

    photoDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        photoDropzone.style.borderColor = '#0b3016';
    });

    photoDropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        photoDropzone.style.borderColor = '';
    });

    photoDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        photoDropzone.style.borderColor = '';
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    photoInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    function showError(msg) {
        errorMessage.textContent = msg;
        errorMessage.classList.remove('hidden');
        uploadedImageObj = null;
        updateGenerateButtonState();
        photoPreview.classList.add('hidden');
        dropzonePlaceholder.classList.remove('hidden');
    }

    function hideError() {
        errorMessage.classList.add('hidden');
    }

    async function handleFile(file) {
        hideError();
        
        // Check size (Max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            showError('File exceeds 10MB limit.');
            return;
        }

        let processFile = file;

        // Handle HEIC
        const filename = file.name.toLowerCase();
        if (filename.endsWith('.heic') || file.type === 'image/heic') {
            try {
                if (typeof heic2any === 'undefined') {
                    showError('HEIC conversion library failed to load.');
                    return;
                }
                const convertedBlob = await heic2any({
                    blob: file,
                    toType: 'image/jpeg',
                    quality: 0.8
                });
                // heic2any might return an array of blobs if it's a sequence, use the first one
                processFile = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
            } catch (err) {
                console.error(err);
                showError('Failed to convert HEIC image.');
                return;
            }
        }

        // Load image to ensure it's readable and to display preview
        const objectUrl = URL.createObjectURL(processFile);
        const img = new Image();
        img.onload = () => {
            uploadedImageObj = img;
            photoPreview.src = objectUrl;
            photoPreview.classList.remove('hidden');
            dropzonePlaceholder.classList.add('hidden');
            updateGenerateButtonState();
        };
        img.onerror = () => {
            showError('Failed to read image file.');
            URL.revokeObjectURL(objectUrl);
        };
        img.src = objectUrl;
    }

    // Form Validation Logic
    function updateGenerateButtonState() {
        const hasPhoto = uploadedImageObj !== null;
        const hasName = inputName.value.trim().length > 0;
        btnGenerate.disabled = !(hasPhoto && hasName);
    }

    inputName.addEventListener('input', updateGenerateButtonState);
    inputRole.addEventListener('input', updateGenerateButtonState);

    // Canvas Drawing Logic
    btnGenerate.addEventListener('click', () => {
        if (btnGenerate.disabled) return;
        
        drawCanvas();
        switchView(viewResult);
    });

    function drawCanvas() {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw the clipped user photo
        ctx.save();
        ctx.beginPath();
        const circleX = 510;
        const circleY = 667;
        const circleRadius = 265;
        
        ctx.arc(circleX, circleY, circleRadius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        
        // Calculate cover-fit dimensions
        const imgRatio = uploadedImageObj.width / uploadedImageObj.height;
        const targetSize = circleRadius * 2;
        let drawWidth, drawHeight, drawX, drawY;

        if (imgRatio > 1) {
            // Landscape
            drawHeight = targetSize;
            drawWidth = targetSize * imgRatio;
            drawX = circleX - drawWidth / 2;
            drawY = circleY - targetSize / 2;
        } else {
            // Portrait or Square
            drawWidth = targetSize;
            drawHeight = targetSize / imgRatio;
            drawX = circleX - targetSize / 2;
            drawY = circleY - drawHeight / 2;
        }

        ctx.drawImage(uploadedImageObj, drawX, drawY, drawWidth, drawHeight);
        ctx.restore();

        // Draw the frame on top
        if (sourceFrame.complete && sourceFrame.naturalWidth > 0) {
            ctx.drawImage(sourceFrame, 0, 0, canvas.width, canvas.height);
            drawText();
        } else {
            // In case frame hasn't loaded yet or failed, try reloading or waiting
            sourceFrame.onload = () => {
                ctx.drawImage(sourceFrame, 0, 0, canvas.width, canvas.height);
                drawText();
            };
            // If it's broken, we still want to draw the text so the user gets something
            sourceFrame.onerror = () => {
                drawText();
            };
            
            // Force reload if naturalWidth is 0 but it's "complete" (broken image)
            if (sourceFrame.complete && sourceFrame.naturalWidth === 0) {
                sourceFrame.src = sourceFrame.src; // Trigger reload
            }
        }
    }

    function drawText() {
        // Name Text
        // x:150, y:995, w:660, h:70
        const nameText = inputName.value.trim().toUpperCase();
        drawAutoShrinkText({
            text: nameText,
            x: 150 + 660 / 2, // Center of the bar
            y: 995 + 70 / 2 + 2, // Center + tiny optical tweak
            maxWidth: 660 - 40,
            baseFontSize: 46,
            color: '#fdf6e3',
            fontFamily: 'Inter',
            fontWeight: '800'
        });

        // Role Text
        // x:220, y:1085, w:530, h:48
        const roleText = inputRole.value.trim().toUpperCase();
        if (roleText) {
            drawAutoShrinkText({
                text: roleText,
                x: 220 + 530 / 2,
                y: 1085 + 48 / 2 + 2,
                maxWidth: 530 - 20, // some padding
                baseFontSize: 32,
                color: '#8b1a1a',
                fontFamily: 'Inter',
                fontWeight: '800'
            });
        }
    }

    function drawAutoShrinkText({ text, x, y, maxWidth, baseFontSize, color, fontFamily, fontWeight }) {
        let fontSize = baseFontSize;
        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        
        // Shrink font size if it exceeds maxWidth
        while (ctx.measureText(text).width > maxWidth && fontSize > 10) {
            fontSize -= 1;
            ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        }
        
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
    }

    // Export & Share Logic
    function slugify(text) {
        return text.toString().toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^\w\-]+/g, '')
            .replace(/\-\-+/g, '-')
            .replace(/^-+/, '')
            .replace(/-+$/, '');
    }

    function downloadPNG() {
        try {
            const nameSlug = slugify(inputName.value.trim()) || 'builder';
            const filename = `hh-goa-2026-pass-${nameSlug}.png`;
            const dataUrl = canvas.toDataURL('image/png');
            
            const link = document.createElement('a');
            link.download = filename;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('Download failed:', error);
            if (error.name === 'SecurityError') {
                alert('Export failed due to browser security restrictions (tainted canvas). Please test this via a local web server (e.g. Live Server) or after deploying, rather than opening the HTML file directly.');
            } else {
                alert('Download failed. Please try again.');
            }
        }
    }

    btnDownload.addEventListener('click', downloadPNG);

    btnShare.addEventListener('click', () => {
        try {
            // First check if canvas is tainted
            canvas.toDataURL('image/png');
            
            const shareText = "I'm building at Hacker Goa House 2026! #HackerHouse2026 #HackerHouseGoa #GoaHackathon #BuildInPublic #BuildShipRepeat #AI #ArtificialIntelligence #FullStack #TechCommunity #Developers #Hackathon #Innovation #DragonBall #Goa 🌴⚡🚀";
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

            if (!isMobile) {
                // Desktop logic: Synchronous to avoid popup blockers
                downloadPNG();
                const intentUrl = `https://x.com/compose/post?text=${encodeURIComponent(shareText)}`;
                window.open(intentUrl, '_blank');
                return;
            }

            // Mobile logic: Use Web Share API which needs a File object (asynchronous toBlob)
            canvas.toBlob(async (blob) => {
                const nameSlug = slugify(inputName.value.trim()) || 'builder';
                const filename = `hh-goa-2026-pass-${nameSlug}.png`;
                const file = new File([blob], filename, { type: 'image/png' });

                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    try {
                        await navigator.share({
                            text: shareText,
                            files: [file]
                        });
                    } catch (err) {
                        console.error('Error sharing:', err);
                        // Fallback if share fails on mobile but supported
                        downloadPNG();
                        window.open(`https://x.com/compose/post?text=${encodeURIComponent(shareText)}`, '_blank');
                    }
                } else {
                    // Fallback for mobile if Web Share API doesn't support files
                    downloadPNG();
                    window.open(`https://x.com/compose/post?text=${encodeURIComponent(shareText)}`, '_blank');
                }
            }, 'image/png');

        } catch (error) {
            console.error('Share failed:', error);
            if (error.name === 'SecurityError') {
                alert('Share failed due to browser security restrictions (tainted canvas). Please test this via a local web server.');
            } else {
                alert('Share failed. Please try again.');
            }
        }
    });
});
