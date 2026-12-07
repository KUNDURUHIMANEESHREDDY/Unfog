FROM node:22-alpine AS weights
RUN mkdir -p /models && wget -q -O /models/qwen2.5-0.5b-instruct-q4_0.gguf https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_0.gguf && echo "7671c0c304e6ce5a7fc577bcb12aba01e2c155cc2efd29b2213c95b18edaf6ed  /models/qwen2.5-0.5b-instruct-q4_0.gguf" | sha256sum -c -
FROM ghcr.io/ggml-org/llama.cpp:server@sha256:fd349ea1bebb5b2eb1e31987260d955261d6c9f2d72bf7768d7922e76f0dcb1a
COPY --from=weights /models /models
CMD ["-m","/models/qwen2.5-0.5b-instruct-q4_0.gguf","--host","0.0.0.0,::","--port","8080","-c","4096","-t","1","-ngl","0","--parallel","1","-b","128","-ub","64","-ctk","q8_0","-ctv","q8_0","-fa","on","-lv","1"]
