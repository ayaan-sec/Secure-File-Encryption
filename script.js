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

        // Action button
        this.actionBtn.addEventListener('click', () => this.processFile());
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
        
        // Check if file is encrypted for decrypt mode
        if (this.mode === 'decrypt' && !file.name.endsWith('.enc')) {
            this.showNotification('Please select an encrypted file (.enc)', 'error');
            return;
        }
        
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

    checkPasswordStrength() {
        const password = this.passwordInput.value;
        if (!password) {
            this.passwordStrength.style.display = 'none';
            return;
        }

        this.passwordStrength.style.display = 'block';
        
        let strength = 0;
        let strengthText = '';
        let strengthClass = '';

        // Length check
        if (password.length >= 8) strength++;
        if (password.length >= 12) strength++;

        // Character variety
        if (/[a-z]/.test(password)) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^a-zA-Z0-9]/.test(password)) strength++;

        if (strength <= 2) {
            strengthText = 'Weak password';
            strengthClass = 'weak';
        } else if (strength <= 4) {
            strengthText = 'Medium strength';
            strengthClass = 'medium';
        } else {
            strengthText = 'Strong password';
            strengthClass = 'strong';
        }

        this.strengthFill.className = `strength-fill ${strengthClass}`;
        this.strengthText.textContent = strengthText;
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
            const fileData = await this.readFileAsArrayBuffer(this.selectedFile);
            this.updateProgress(25, this.mode === 'encrypt' ? 'Compressing...' : 'Reading file...');

            let processedData;
            if (this.mode === 'encrypt') {
                processedData = await this.encryptFile(fileData, this.passwordInput.value);
                this.updateProgress(75, 'Finalizing encryption...');
            } else {
                processedData = await this.decryptFile(fileData, this.passwordInput.value);
                this.updateProgress(75, 'Decompressing...');
            }

            this.updateProgress(90, 'Preparing download...');
            await this.downloadFile(processedData);
            
            this.updateProgress(100, this.mode === 'encrypt' ? 'Encryption complete!' : 'Decryption complete!');
            
            setTimeout(() => {
                this.showNotification(
                    this.mode === 'encrypt' ? 'File encrypted successfully!' : 'File decrypted successfully!',
                    'success'
                );
                this.resetProgress();
            }, 1000);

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

    readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    }

    async encryptFile(fileData, password) {
        try {
            // Compress the file first
            const compressedData = pako.deflate(new Uint8Array(fileData));
            
            // Convert compressed data to base64 string first
            const compressedBase64 = btoa(String.fromCharCode.apply(null, compressedData));
            
            // Generate key from password
            const key = CryptoJS.PBKDF2(password, 'salt', {
                keySize: 256/32,
                iterations: 10000
            });

            // Encrypt the compressed data
            const encrypted = CryptoJS.AES.encrypt(
                compressedBase64,
                key,
                { mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }
            );

            // Convert to base64 for download
            const encryptedBase64 = encrypted.toString();
            
            return {
                data: encryptedBase64,
                name: this.selectedFile.name + '.enc',
                isEncrypted: true
            };
        } catch (error) {
            throw new Error('Encryption failed: ' + error.message);
        }
    }

    async decryptFile(fileData, password) {
        try {
            // Convert array buffer to string
            const encryptedText = new TextDecoder().decode(fileData);
            
            // Generate key from password
            const key = CryptoJS.PBKDF2(password, 'salt', {
                keySize: 256/32,
                iterations: 10000
            });

            // Decrypt the data
            const decrypted = CryptoJS.AES.decrypt(encryptedText, key, {
                mode: CryptoJS.mode.CBC,
                padding: CryptoJS.pad.Pkcs7
            });

            // Convert to string and then back to bytes
            const decryptedBase64 = decrypted.toString(CryptoJS.enc.Utf8);
            
            // Convert base64 back to bytes
            const decryptedBytes = Uint8Array.from(atob(decryptedBase64), c => c.charCodeAt(0));

            // Decompress the data
            const decompressedData = pako.inflate(decryptedBytes);
            
            return {
                data: decompressedData,
                name: this.selectedFile.name.replace('.enc', ''),
                isEncrypted: false
            };
        } catch (error) {
            throw new Error('Decryption failed - incorrect password or corrupted file');
        }
    }

    async downloadFile(processedData) {
        const blob = new Blob([processedData.data], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = processedData.name;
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
