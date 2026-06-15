from flask import Flask, render_template, request, send_file, jsonify
from werkzeug.utils import secure_filename
import os
import io
import gzip
import hashlib
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives import hashes, padding
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.backends import default_backend
import base64
import tempfile
import secrets

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max file size

class FileEncryptor:
    def __init__(self):
        # Allow all file types - no restrictions
        self.allowed_extensions = None
    
    def allowed_file(self, filename):
        # Allow all files - no extension checking
        return True
    
    def derive_key(self, password: str, salt: bytes) -> bytes:
        """Derive encryption key from password using PBKDF2"""
        kdf = PBKDF2HMAC(
            algorithm=hashes.SHA256(),
            length=32,
            salt=salt,
            iterations=100000,
            backend=default_backend()
        )
        return kdf.derive(password.encode())
    
    def compress_data(self, data: bytes) -> bytes:
        """Compress data using gzip"""
        return gzip.compress(data)
    
    def decompress_data(self, data: bytes) -> bytes:
        """Decompress data using gzip"""
        return gzip.decompress(data)
    
    def encrypt_file(self, file_data: bytes, password: str) -> tuple[bytes, bytes]:
        """Encrypt file data with AES-256-CBC"""
        # Generate random salt and IV
        salt = secrets.token_bytes(16)
        iv = secrets.token_bytes(16)
        
        # Derive key from password
        key = self.derive_key(password, salt)
        
        # Compress the data first
        compressed_data = self.compress_data(file_data)
        
        # Apply PKCS7 padding
        padder = padding.PKCS7(128).padder()
        padded_data = padder.update(compressed_data) + padder.finalize()
        
        # Encrypt the data
        cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
        encryptor = cipher.encryptor()
        encrypted_data = encryptor.update(padded_data) + encryptor.finalize()
        
        # Return salt + iv + encrypted_data
        return salt + iv + encrypted_data, salt
    
    def decrypt_file(self, encrypted_data: bytes, password: str) -> bytes:
        """Decrypt file data with AES-256-CBC"""
        # Extract salt, IV, and encrypted data
        salt = encrypted_data[:16]
        iv = encrypted_data[16:32]
        ciphertext = encrypted_data[32:]
        
        # Derive key from password
        key = self.derive_key(password, salt)
        
        # Decrypt the data
        cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
        decryptor = cipher.decryptor()
        padded_data = decryptor.update(ciphertext) + decryptor.finalize()
        
        # Remove PKCS7 padding
        unpadder = padding.PKCS7(128).unpadder()
        compressed_data = unpadder.update(padded_data) + unpadder.finalize()
        
        # Decompress the data
        return self.decompress_data(compressed_data)
    
    def check_password_strength(self, password: str) -> dict:
        """Check password strength and return score and feedback"""
        score = 0
        feedback = []
        
        # Length checks
        if len(password) >= 8:
            score += 1
        else:
            feedback.append("Use at least 8 characters")
        
        if len(password) >= 12:
            score += 1
        
        # Character variety
        if any(c.islower() for c in password):
            score += 1
        else:
            feedback.append("Include lowercase letters")
        
        if any(c.isupper() for c in password):
            score += 1
        else:
            feedback.append("Include uppercase letters")
        
        if any(c.isdigit() for c in password):
            score += 1
        else:
            feedback.append("Include numbers")
        
        if any(c in "!@#$%^&*()_+-=[]{}|;:,.<>?" for c in password):
            score += 1
        else:
            feedback.append("Include special characters")
        
        # Determine strength level
        if score <= 2:
            strength = "weak"
        elif score <= 4:
            strength = "medium"
        else:
            strength = "strong"
        
        return {
            "score": score,
            "strength": strength,
            "feedback": feedback
        }

encryptor = FileEncryptor()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/check_password', methods=['POST'])
def check_password():
    data = request.get_json()
    password = data.get('password', '')
    
    if not password:
        return jsonify({"strength": "", "score": 0})
    
    result = encryptor.check_password_strength(password)
    return jsonify(result)

@app.route('/encrypt', methods=['POST'])
def encrypt_file():
    try:
        if 'file' not in request.files:
            return jsonify({"error": "No file provided"}), 400
        
        file = request.files['file']
        password = request.form.get('password', '')
        
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        if not password:
            return jsonify({"error": "Password is required"}), 400
        
        # Read file data
        file_data = file.read()
        
        # Encrypt the file
        encrypted_data, salt = encryptor.encrypt_file(file_data, password)
        
        # Create encrypted filename
        original_filename = secure_filename(file.filename)
        encrypted_filename = f"{original_filename}.enc"
        
        # Create a temporary file to send
        temp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.enc')
        temp_file.write(encrypted_data)
        temp_file.close()
        
        return send_file(
            temp_file.name,
            as_attachment=True,
            download_name=encrypted_filename,
            mimetype='application/octet-stream'
        )
        
    except Exception as e:
        return jsonify({"error": f"Encryption failed: {str(e)}"}), 500

@app.route('/decrypt', methods=['POST'])
def decrypt_file():
    try:
        if 'file' not in request.files:
            return jsonify({"error": "No file provided"}), 400
        
        file = request.files['file']
        password = request.form.get('password', '')
        
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        if not password:
            return jsonify({"error": "Password is required"}), 400
        
        if not file.filename.endswith('.enc'):
            return jsonify({"error": "Invalid encrypted file format"}), 400
        
        # Read encrypted file data
        encrypted_data = file.read()
        
        # Decrypt the file
        try:
            decrypted_data = encryptor.decrypt_file(encrypted_data, password)
        except Exception as e:
            return jsonify({"error": "Decryption failed - incorrect password or corrupted file"}), 400
        
        # Create original filename
        original_filename = secure_filename(file.filename[:-4])  # Remove .enc extension
        
        # Create a temporary file to send
        temp_file = tempfile.NamedTemporaryFile(delete=False)
        temp_file.write(decrypted_data)
        temp_file.close()
        
        return send_file(
            temp_file.name,
            as_attachment=True,
            download_name=original_filename,
            mimetype='application/octet-stream'
        )
        
    except Exception as e:
        return jsonify({"error": f"Decryption failed: {str(e)}"}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
