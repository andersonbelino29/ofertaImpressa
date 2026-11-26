# docs

Site de documentação das APIs do OfertaHub (Fumadocs), na porta 4000.

```bash
bun run dev          # dentro de apps/docs → http://localhost:4000
```

- Conteúdo em `content/docs/<seção>/*.mdx`; a ordem do menu fica nos `meta.json`.
- As abas do topo ficam em `src/app/docs/layout.tsx` e os links da home em `src/lib/layout.shared.tsx`.
- A referência completa de cada endpoint é gerada do código em `http://localhost:3000/docs`
  (Platform API) e `http://localhost:3002/docs` (Auth API); estas páginas explicam o uso.
- Ao mudar uma rota ou regra de negócio, atualize a página da área correspondente.
