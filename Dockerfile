# ==========================================
# Etapa 1: Build de la aplicación
# ==========================================
FROM node:22-alpine AS builder

WORKDIR /app

# Desactivar husky en entorno Docker
ENV HUSKY=0

# Copiar manifiestos de paquetes
COPY package*.json ./

# Instalar todas las dependencias para compilar
RUN npm ci

# Copiar archivos de configuración y código fuente
COPY tsconfig*.json nest-cli.json ./
COPY src/ ./src/

# Compilar proyecto NestJS a JavaScript (dist/)
RUN npm run build

# ==========================================
# Etapa 2: Entorno de Producción con PM2
# ==========================================
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HUSKY=0
ENV PM2_DISCRETE_MODE=true

# Instalar PM2 globalmente para gestionar los procesos dentro del contenedor
RUN npm install -g pm2

# Copiar manifiestos e instalar solo dependencias de producción
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# Copiar build compilado y configuración de PM2
COPY --from=builder /app/dist ./dist
COPY ecosystem.config.js ./

# Directorio para logs
RUN mkdir -p logs

# Exponer puerto por defecto (se puede sobreescribir con PORT en .env)
EXPOSE 3003

# pm2-runtime mantiene el contenedor en ejecución y redirige logs a stdout/stderr
CMD ["pm2-runtime", "start", "ecosystem.config.js"]
