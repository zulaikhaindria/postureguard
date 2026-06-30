# ═══════════════════════════════════════════════
# DOCKERFILE — PostureGuard
# Untuk deploy ke Back4App Container as a Service
# ═══════════════════════════════════════════════
 
# Base image — Node.js versi LTS, varian alpine (ringan)
FROM node:20-alpine
 
# Set direktori kerja di dalam container
WORKDIR /app
 
# Copy package.json dan package-lock.json dulu
# (supaya layer Docker bisa di-cache, build lebih cepat
# kalau dependencies tidak berubah)
COPY package*.json ./
 
# Install semua dependencies
RUN npm install --production
 
# Copy semua file project ke dalam container
COPY . .
 
# Back4App secara default expose port 80 atau baca dari env PORT
# Pastikan aplikasi listen di port yang sesuai
EXPOSE 8080
 
# Set environment variable PORT default
# (Back4App biasanya inject PORT sendiri, ini fallback)
ENV PORT=8080
 
# Jalankan aplikasi
CMD ["npm", "start"]