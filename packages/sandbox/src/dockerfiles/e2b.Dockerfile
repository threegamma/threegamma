FROM e2bdev/base:latest

RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN npm install -g typescript esbuild tsx
RUN mkdir -p /home/user/workspace/game /home/user/workspace/loom
RUN chown -R user:user /home/user/workspace

WORKDIR /home/user/workspace
