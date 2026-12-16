FROM node:20-slim
RUN apt-get update && apt-get install -y openssl
WORKDIR /app
COPY package.json .
RUN npm i
COPY . .
RUN npx prisma generate
CMD ["npm","start"]
