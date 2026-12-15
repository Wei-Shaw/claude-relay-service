# claude-sdk：用官方 CLI `claude` 提供 Anthropic 格式的 Messages API，每个账户一个配置目录
# 仅供内网访问；各订阅的 token 只保存在 /accounts 卷中
FROM node:20-slim

# 固定 CLI 版本：新模型需要较新的 CLI（见 docs/claude-sdk.md）
RUN npm install -g @anthropic-ai/claude-code@2.1.337 && npm cache clean --force
# tini 作为 PID 1，回收被杀 CLI 的子进程，避免僵尸进程
RUN apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json server.mjs runner.mjs auth.mjs ./

# node 镜像自带 node 用户（uid 1000），CLI 登录与运行使用同一 uid
RUN mkdir -p /accounts && chown node:node /accounts
USER node
ENV NODE_ENV=production CLAUDE_SDK_ACCOUNTS_DIR=/accounts PORT=8787
VOLUME /accounts
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8787/health').then((r)=>process.exit(r.ok?0:1),()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.mjs"]
