FROM node:20-slim
WORKDIR /app
COPY package.json .
RUN npm i
COPY . .
ARG NEXT_PUBLIC_API=http://localhost:4000
ENV NEXT_PUBLIC_API=$NEXT_PUBLIC_API
RUN npm run build
CMD ["npm","start"]
