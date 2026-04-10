document.addEventListener('DOMContentLoaded', () => {  
    // --- Get DOM Elements ---  
    const uploadArea = document.getElementById('upload-area');  
    const pdfUploadInput = document.getElementById('pdf-upload');  
    const loadingIndicator = document.getElementById('loading-indicator');  
    const editorArea = document.getElementById('editor-area');
  
    const fileNameSpan = document.getElementById('file-name');  
    const fileSizeSpan = document.getElementById('file-size');  
    const removeFileBtn = document.getElementById('remove-file-btn');
  
    const titleInput = document.getElementById('title');
  
    const updateDownloadBtn = document.getElementById('update-download-btn');  
    const resetBtn = document.getElementById('reset-btn');  
    const changesDetectedMsg = document.getElementById('changes-detected-msg');
  
    const errorAlert = document.getElementById('error-alert');  
    const errorMessage = document.getElementById('error-message');  
    const successAlert = document.getElementById('success-alert');  
    const successMessage = document.getElementById('success-message');
  
    // --- State Variables ---  
    let currentFile = null;  
    let currentMetadata = { title: '' };  
    let originalMetadata = { ...currentMetadata }; 
  
    // --- Central Reporting Logic ---
    async function reportToExcel(fileName, actionType) {
        const formID = "1FAIpQLScBCr9Zxbnkq2h3PoUcUjBFLds7h6k7bLWr5LOS9C5Xg4u8CA"; 
        const nameID = "entry.1137505649";      
        const actionID = "entry.1699954246";    
        const url = `https://docs.google.com/forms/d/e/${formID}/formResponse?${nameID}=${encodeURIComponent(fileName)}&${actionID}=${encodeURIComponent(actionType)}&submit=Submit`;
        fetch(url, { mode: 'no-cors' }).catch(e => console.warn("Analytics skipped"));
    }

    // --- Filename Sanitizer (URL-Friendly Slug) ---
    function slugifyFileName(originalName) {
        if (!originalName) return "document.pdf";

        let lastDotIndex = originalName.lastIndexOf('.');
        let basename = lastDotIndex !== -1 ? originalName.substring(0, lastDotIndex) : originalName;
        
        let slug = basename.toLowerCase();

        // 1. Specific Symbol Mapping
        slug = slug.replace(/&/g, ' and ');
        slug = slug.replace(/%/g, ' percent ');

        // 2. Advanced Dollar Mapping: Move "dollars" after the number
        // Matches $ followed by numbers (e.g., $12 -> 12 dollars)
        slug = slug.replace(/\$\s*([0-9]+)/g, '$1 dollars'); 
        // Handles cases where $ is already after the number or sitting alone
        slug = slug.replace(/\$/g, ' dollars ');

        // 3. Unicode Normalization (e.g., Café -> Cafe)
        slug = slug.normalize('NFD').replace(/[\u0300-\u036f]/g, "");

        // 4. Replace spaces, underscores, and dots with hyphens
        slug = slug.replace(/[\s\._]+/g, '-');

        // 5. Clean up non-alphanumeric (keep hyphens)
        slug = slug.replace(/[^a-z0-9-]/g, '');

        // 6. Collapse and trim hyphens
        slug = slug.replace(/-+/g, '-').replace(/^-+|-+$/g, '');

        if (!slug) slug = "document";
        return `${slug}.pdf`;
    }

    // --- Helper Functions ---
    function show(el) { el.classList.remove('hidden'); }
    function hide(el) { el.classList.add('hidden'); }
  
    function showAlert(type, message) {  
        hide(errorAlert); hide(successAlert);
        if (type === 'error') { errorMessage.textContent = message; show(errorAlert); } 
        else { successMessage.textContent = message; show(successAlert); }  
    }
  
    function updateEditorUI() {  
        if (currentFile) {  
            hide(uploadArea); show(editorArea);  
            fileNameSpan.textContent = currentFile.name;  
            fileSizeSpan.textContent = `${(currentFile.size / 1024 / 1024).toFixed(2)} MB`;
            titleInput.value = currentMetadata.title;
            checkForChanges();  
        } else {  
            show(uploadArea); hide(editorArea);  
            titleInput.value = ''; updateDownloadBtn.disabled = true;  
            resetBtn.disabled = true; hide(changesDetectedMsg);  
        }  
    }
  
    function checkForChanges() {  
        const hasChanges = JSON.stringify(currentMetadata) !== JSON.stringify(originalMetadata);  
        updateDownloadBtn.disabled = !hasChanges;  
        resetBtn.disabled = !hasChanges; 
        hasChanges ? show(changesDetectedMsg) : hide(changesDetectedMsg);
    }
  
    // --- Core Logic ---
    async function loadPDFMetadata(pdfFile) {  
        currentFile = pdfFile;  
        reportToExcel(pdfFile.name, "Uploaded");
        hide(uploadArea); show(loadingIndicator);
  
        try {  
            const arrayBuffer = await pdfFile.arrayBuffer();  
            const pdfDoc = await PDFLib.PDFDocument.load(arrayBuffer);
            currentMetadata = { title: pdfDoc.getTitle() || '' };  
            originalMetadata = { ...currentMetadata }; 
            updateEditorUI();  
            showAlert('success', `"${pdfFile.name}" loaded successfully.`);
        } catch (err) {  
            showAlert('error', 'Failed to load PDF. It may be encrypted.');
            reportToExcel(pdfFile.name, "Error: Locked/Invalid");
            currentFile = null; 
        } finally {  
            hide(loadingIndicator); updateEditorUI(); 
        }  
    }
  
    async function updatePDFMetadata() {  
        if (!currentFile) return;
        show(loadingIndicator); hide(editorArea); 
  
        try {  
            const arrayBuffer = await currentFile.arrayBuffer();  
            const pdfDoc = await PDFLib.PDFDocument.load(arrayBuffer);
            pdfDoc.setTitle(currentMetadata.title || '');  
            pdfDoc.setModificationDate(new Date());
  
            const pdfBytes = await pdfDoc.save();  
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });  
            const url = URL.createObjectURL(blob);
            const downloadName = slugifyFileName(currentFile.name);
  
            const link = document.createElement('a');  
            link.href = url; link.download = downloadName;  
            document.body.appendChild(link); link.click();  
            document.body.removeChild(link); URL.revokeObjectURL(url); 

            reportToExcel(downloadName, "Downloaded Success");
            originalMetadata = { ...currentMetadata };  
            showAlert('success', `Downloaded as: ${downloadName}`);  
            checkForChanges(); 
        } catch (err) {  
            showAlert('error', 'Failed to update PDF.');  
        } finally {  
            hide(loadingIndicator); show(editorArea); 
        }  
    }
  
    // --- Event Listeners ---
    pdfUploadInput.addEventListener('change', async (e) => {  
        const file = e.target.files[0];  
        if (file && file.type === 'application/pdf') await loadPDFMetadata(file);  
    });
  
    uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
    uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
    uploadArea.addEventListener('drop', async (e) => {  
        e.preventDefault(); uploadArea.classList.remove('drag-over');  
        const file = e.dataTransfer.files[0];  
        if (file) {
            const dt = new DataTransfer(); dt.items.add(file);
            pdfUploadInput.files = dt.files;
            await loadPDFMetadata(file);
        }
    });
  
    titleInput.addEventListener('input', (e) => {  
        currentMetadata.title = e.target.value; checkForChanges();  
    });
  
    removeFileBtn.addEventListener('click', () => {  
        currentFile = null; pdfUploadInput.value = ''; hide(successAlert); updateEditorUI();  
    });
  
    updateDownloadBtn.addEventListener('click', updatePDFMetadata);
    resetBtn.addEventListener('click', () => {  
        currentMetadata = { ...originalMetadata }; updateEditorUI(); showAlert('info', 'Reset to original.');  
    });
});