FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/out ./out
COPY --from=build /app/scripts/serve-static.mjs ./scripts/serve-static.mjs
EXPOSE 3847
CMD ["node", "scripts/serve-static.mjs"]
