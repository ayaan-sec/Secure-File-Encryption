class FileEncryptor {
    constructor() {
        this.mode = 'encrypt';
        this.selectedFile = null;
        this.init();
    }

    init() {
        this.setupElements();
        this.setupEventListeners();
    }

    setupElements() {
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.fileInfo = document.getElementById('fileInfo');
        this.fileName = document.getElementById('fileName');
        this.fileSize = document.getElementById('fileSize');
        this.removeFileBtn = document.getElementById('removeFile');
        this.passwordInput = document.getElementById('password');
        this.passwordToggle = document.getElementById('passwordToggle');
        this.passwordStrength = document.getElementById('passwordStrength');
        this.strengthFill = document.getElementById('strengthFill');
        this.strengthText = document.getElementById('strengthText');
        this.actionBtn = document.getElementById('actionBtn');
        this.progressSection = document.getElementById('progressSection');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.notification = document.getElementById('notification');
        this.notificationText = document.getElementById('notificationText');
        this.toggleBtns = document.querySelectorAll('.toggle-btn');
        this.fileForm = document.getElementById('fileForm');
    }

    setupEventListeners() {
        // Mode toggle
        this.toggleBtns.forEach(btn => {
            btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
        });

        // File upload
        this.uploadArea.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e.target.files[0]));
        
        // Drag and drop
        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('dragover');
        });

        this.uploadArea.addEventListener('dragleave', () => {
            this.uploadArea.classList.remove('dragover');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file) this.handleFileSelect(file);
        });

        // Remove file
        this.removeFileBtn.addEventListener('click', () => this.removeFile());

        // Password
        this.passwordInput.addEventListener('input', () => {
            this.checkPasswordStrength();
            this.updateActionButton();
        });

        this.passwordToggle.addEventListener('click', () => this.togglePasswordVisibility());

        // Form submission
        this.fileForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.processFile();
        });
    }

    setMode(mode) {
        this.mode = mode;
        this.toggleBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
        
        const btnText = this.actionBtn.querySelector('.btn-text');
        const btnIcon = this.actionBtn.querySelector('.btn-icon');
        
        if (mode === 'encrypt') {
            btnText.textContent = 'Encrypt File';
            btnIcon.innerHTML = '<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>';
        } else {
            btnText.textContent = 'Decrypt File';
            btnIcon.innerHTML = '<path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/><path d="M12 8v8m0-8l-3 3m3-3l3 3"/>';
        }
        
        this.updateActionButton();
    }

    handleFileSelect(file) {
        if (!file) return;
        
        // All file types are now allowed
        this.selectedFile = file;
        this.fileName.textContent = file.name;
        this.fileSize.textContent = this.formatFileSize(file.size);
        
        this.uploadArea.querySelector('.upload-content').style.display = 'none';
        this.fileInfo.style.display = 'block';
        
        this.updateActionButton();
    }

    removeFile() {
        this.selectedFile = null;
        this.fileInput.value = '';
        this.uploadArea.querySelector('.upload-content').style.display = 'flex';
        this.fileInfo.style.display = 'none';
        this.updateActionButton();
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    async checkPasswordStrength() {
        const password = this.passwordInput.value;
        if (!password) {
            this.passwordStrength.style.display = 'none';
            return;
        }

        this.passwordStrength.style.display = 'block';
        
        try {
            const response = await fetch('/check_password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ password: password })
            });
            
            const result = await response.json();
            
            let strengthClass = '';
            if (result.strength === 'weak') {
                strengthClass = 'weak';
            } else if (result.strength === 'medium') {
                strengthClass = 'medium';
            } else {
                strengthClass = 'strong';
            }

            this.strengthFill.className = `strength-fill ${strengthClass}`;
            this.strengthText.textContent = result.strength.charAt(0).toUpperCase() + result.strength.slice(1) + ' password';
            
        } catch (error) {
            console.error('Password strength check failed:', error);
        }
    }

    togglePasswordVisibility() {
        const type = this.passwordInput.type === 'password' ? 'text' : 'password';
        this.passwordInput.type = type;
        
        this.passwordToggle.querySelector('.eye-open').style.display = 
            type === 'password' ? 'block' : 'none';
        this.passwordToggle.querySelector('.eye-closed').style.display = 
            type === 'password' ? 'none' : 'block';
    }

    updateActionButton() {
        const hasFile = this.selectedFile !== null;
        const hasPassword = this.passwordInput.value.length > 0;
        
        this.actionBtn.disabled = !(hasFile && hasPassword);
    }

    async processFile() {
        if (!this.selectedFile || !this.passwordInput.value) return;

        this.actionBtn.disabled = true;
        this.actionBtn.classList.add('processing');
        this.progressSection.style.display = 'block';
        this.updateProgress(0, 'Preparing...');

        try {
            const formData = new FormData();
            formData.append('file', this.selectedFile);
            formData.append('password', this.passwordInput.value);

            const endpoint = this.mode === 'encrypt' ? '/encrypt' : '/decrypt';
            
            this.updateProgress(25, this.mode === 'encrypt' ? 'Encrypting...' : 'Decrypting...');

            const response = await fetch(endpoint, {
                method: 'POST',
                body: formData
            });

            this.updateProgress(75, 'Processing...');

            if (response.ok) {
                // Get the filename from response headers or create one
                const contentDisposition = response.headers.get('Content-Disposition');
                let filename = this.mode === 'encrypt' 
                    ? this.selectedFile.name + '.enc'
                    : this.selectedFile.name.replace('.enc', '');
                
                if (contentDisposition) {
                    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
                    if (filenameMatch && filenameMatch[1]) {
                        filename = filenameMatch[1].replace(/['"]/g, '');
                    }
                }

                // Convert response to blob and download
                const blob = await response.blob();
                this.downloadFile(blob, filename);
                
                this.updateProgress(100, this.mode === 'encrypt' ? 'Encryption complete!' : 'Decryption complete!');
                
                setTimeout(() => {
                    this.showNotification(
                        this.mode === 'encrypt' ? 'File encrypted successfully!' : 'File decrypted successfully!',
                        'success'
                    );
                    this.resetProgress();
                }, 1000);
            } else {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Processing failed');
            }

        } catch (error) {
            console.error('Processing error:', error);
            this.showNotification(
                this.mode === 'encrypt' ? 'Encryption failed: ' + error.message : 'Decryption failed: ' + error.message,
                'error'
            );
            this.resetProgress();
        } finally {
            this.actionBtn.disabled = false;
            this.actionBtn.classList.remove('processing');
        }
    }

    downloadFile(blob, filename) {
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
    }

    updateProgress(percent, text) {
        this.progressFill.style.width = percent + '%';
        this.progressText.textContent = text;
    }

    resetProgress() {
        setTimeout(() => {
            this.progressSection.style.display = 'none';
            this.progressFill.style.width = '0%';
            this.progressText.textContent = '';
        }, 2000);
    }

    showNotification(message, type = 'success') {
        this.notificationText.textContent = message;
        this.notification.className = `notification ${type}`;
        
        // Update icon based on type
        const icon = this.notification.querySelector('.notification-icon');
        if (type === 'error') {
            icon.innerHTML = '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>';
        } else {
            icon.innerHTML = '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>';
        }
        
        this.notification.classList.add('show');
        
        setTimeout(() => {
            this.notification.classList.remove('show');
        }, 4000);
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new FileEncryptor();
});
