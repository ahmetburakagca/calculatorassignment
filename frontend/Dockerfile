# Build the static site.
FROM node:24-alpine AS build
WORKDIR /app

# Dependencies first, so this layer is reused until the lockfile changes.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# The address the browser uses to reach the backend. It is compiled into the
# JavaScript, so it is a build argument rather than a runtime variable.
ARG VITE_API_BASE_URL=http://localhost:8080
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# Serve the built files. The image contains no Node and no source code.
FROM nginx:1.29-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
