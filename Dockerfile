# ---------- Build stage ----------
FROM node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Install all dependencies (including dev) for building
COPY package*.json ./
RUN npm ci

# Copy source code and build the app
COPY . .
RUN npm run build

# ---------- Runtime stage ----------
FROM node:20-alpine AS runner

ENV NODE_ENV=production
WORKDIR /app

# Copy built assets and only needed source files for preview
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/vite.config.ts ./vite.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/src ./src
COPY --from=builder /app/server ./server
COPY --from=builder /app/package*.json ./

# Copy node_modules from the builder (includes Vite and other dev tools needed for preview)
COPY --from=builder /app/node_modules ./node_modules

# Expose the Vite preview port (default 4173)
EXPOSE 4173

# Run the Vite preview server on all interfaces
CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "4173"]
