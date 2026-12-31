# Sprint Interface Gráfica

## Decisão oficial

O EstudoTOP Simulados possui exatamente duas interfaces visuais oficiais: **Dark Premium** e **Clean Premium**. Diferenças de composição e estados funcionais são permitidas, mas nenhuma página deve criar uma terceira identidade visual.

## Filtros e criação de questões no Simulado (30/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- Os controles de filtro de questões têm fonte única: `app/components/questions/QuestionFilterControls.tsx`, usada pelo Banco, por Questões a Revisar e pela seleção do Simulado. Não criar cópias locais.
- Os modais "Criar questão a partir de modelo" e "Criar questões manualmente" são Dark Premium: overlay escuro, `et-admin-dark-panel`, cabeçalho e rodapé fixos e rolagem interna. Os campos são os do `QuestionEditor` padrão.
- `QuestionTemplatePicker` recebeu a variante `dark`; sem ela, a aparência anterior de `/questoes/nova` permanece.
- Em questão nova, a falta de tópicos mostra só o aviso no topo do cartão, sem o destaque âmbar usado em questões existentes.

## Fonte da verdade

- `app/globals.css`: contratos, tokens e aliases globais.
- `app/components/AppShell.tsx`: declaração da interface utilizada por cada shell autenticado.
- `app/components/ui/PageBackground.tsx`: aplicação explícita da base escolhida em páginas administrativas.
- `app/components/ui/`: componentes reutilizáveis de botões, campos, cards, tabelas, modais e estados.

## Dark Premium

A referência preservada é o Admin, especialmente `/admin/jornadas/[id]`. O contrato neutro é `.et-interface-dark`; `.et-admin-dark-*` permanece como família operacional compatível. A identidade usa canvas profundo, superfícies escuras elevadas, bordas translúcidas, texto slate claro, laranja institucional, sombras profundas e glows discretos.

Os switches da Dark Premium possuem contraste próprio: no estado desligado, trilho, borda e marcador permanecem discretos, porém claramente distinguíveis do card; no estado ligado, o laranja institucional mantém o destaque. O tratamento visual não altera tamanho, animação ou comportamento e não se aplica aos controles da Clean Premium.

### Composição, backgrounds e rolagem

No Admin, a coluna principal do `AppShell` é o contêiner de rolagem no desktop e `.et-admin-dark-content` é responsável pelo canvas global. Somente um filho direto que declare explicitamente `.et-admin-dark-page` pode ter seu background neutralizado para deixar esse canvas aparecer. Nunca se deve apagar genericamente o background de todo `main` ou `div` descendente: fullscreens, overlays, drawers, painéis fixos e camadas decorativas precisam conservar a superfície definida pelo próprio componente.

Um modal Dark usa backdrop deliberadamente translúcido e pode revelar a página desfocada ao fundo. Um fullscreen de trabalho deve cobrir a viewport com background opaco, possuir sua própria rolagem quando necessário e conter o encadeamento dessa rolagem, impedindo que header, sidebar, footer ou conteúdo inferior apareçam durante o uso.

## Clean Premium

A referência preservada é a Área do Aluno. O contrato neutro é `.et-interface-clean`. `.student-theme`, `.teacher-theme` e `.et-admin-clean-content` permanecem como aliases e camadas de compatibilidade. A identidade usa canvas claro, superfícies brancas, bordas slate suaves, texto escuro, laranja institucional, azul complementar, cores semânticas e sombras leves.

## Escolha e compatibilidade

Toda página nova ou revisada deve declarar uma das duas bases. A escolha é de produto, não do perfil. O shell do aluno pode combinar cabeçalho escuro com conteúdo Clean Premium sem constituir uma terceira interface.

Páginas administrativas claras, como `/questoes/nova`, `/questoes/importar` e `/questoes/gerar-ia`, usam `.et-admin-clean-content` dentro do shell Dark Premium. Essa camada impede que normalizações escuras alterem o conteúdo Clean Premium.

A interface utilizada para criar ou importar uma questão não acompanha a entidade. A apresentação é determinada pela página atual: o importador e seus editores contextuais usam Clean Premium; os cards vinculados na edição do simulado usam Dark Premium, independentemente da origem da questão.

Particularidades locais devem atender somente necessidades funcionais ou de composição. Tokens permanentes devem evoluir na base global. Os aliases atuais não devem ser removidos ou renomeados em massa; a adoção das classes neutras é progressiva.

## Escopo

A consolidação não converteu páginas, alterou regras de negócio ou redesenhou componentes. Responsividade, shells, header, sidebar, footer e rotas de foco foram preservados.

Nenhuma migration foi criada ou alterada nesta Sprint.

## 07/09/2026 - Acabamento editorial global do Admin Clean

Implementado em Sistema e main-worktree por orientacao expressa do responsavel, preservando as alteracoes preexistentes de cada arvore. Esta entrega evolui a Clean Premium; nao cria uma terceira interface.

### Diagnostico e consumidores

Antes, et-interface-clean declarava o contrato neutro e et-admin-clean-content neutralizava estilos Dark. As paginas combinavam fundos cinza, cards brancos e valores locais de borda/sombra. Agora o acabamento editorial esta centralizado em app/globals.css, restrito a et-admin-clean-content.

| Consumidor | Aplicacao |
| --- | --- |
| /questoes/importar | Hero e componentes herdados; etapas numeradas, processamento, metricas, estados, metadados e alternativas com classes semanticas. |
| /questoes/nova | Hero e componentes herdados; superficie de questao, metadados, alternativas e acao de salvar integrados. |
| /questoes/gerar-ia | Hero e componentes herdados; questoes, estados, alternativas e metricas integrados. Coluna lateral inicia em xl; cards permitem popovers fora dos limites. |
| /simulados/[id]/editar - criar manualmente em lote | Somente o fullscreen Clean: cards, metadados, alternativas e acoes responsivas. Mantidos superficie opaca, rolagem propria e limite max-w-6xl. |
| /simulados/[id]/editar - importar com IA | Herda o importador existente com seu contexto de destino preservado. |
| /questoes/[id]/editar e demais paginas Dark | Nao convertidas. QuestionEditor e cards vinculados ao Simulado continuam Dark. |

### Contrato central

PageBackground variant=light ativa et-interface-clean, et-admin-clean-content, et-clean-page e et-clean-container. Componentes light existentes fornecem os hooks; nao basta adicionar bg-white para classificar uma pagina como Clean.

- Tokens --et-interface-* reutilizados no escopo administrativo: canvas, surface, surface-elevated, border, text, muted, accent, accent-secondary, shadow e radius.
- Tokens --et-clean-*: canvas, orange-fill, border-orange/blue/green/red, shadow-sm/lg, glow-orange/blue/green/red, radius-field/panel.
- Estrutura: et-clean-page, et-clean-container, et-clean-hero, et-clean-title, et-clean-section-title, et-clean-description, et-clean-label.
- Superficies: et-clean-card, et-clean-question, et-clean-question-body, et-clean-processing, et-clean-metadata e et-clean-metadata-grid.
- Controles: et-clean-field, et-clean-field-group, et-clean-textarea, et-clean-button e variantes primary/secondary/danger, et-clean-popover, et-clean-step.
- Progresso: et-clean-progress-track/fill, et-clean-metrics, et-clean-metric, et-clean-metric-value/label.
- Estados: et-clean-success, et-clean-danger, et-clean-warning, et-clean-info e et-clean-selected. Laranja indica acao/selecao; verde acerto/sucesso; vermelho erro/duplicata; ambar atencao; azul informacao e topicos. Preservada a semantica anterior das assertivas Certo/Errado.
- Edicao: et-clean-editor, et-clean-toolbar, et-clean-editor-row, et-clean-alternative, et-clean-alternative-correct e et-clean-topics.

Canvas usa luz radial laranja/azul sobre gradiente claro; cards usam superficies brancas elevadas. Container ate 1480px, padding 32/40/64 e faixa notebook 24/28/56; fullscreen nao recebe essa largura. H1 34/40, reduzido para 28/34 abaixo de 1024; titulos 20/26; campos 48px, botoes 44px. Fonte Inter ja carregada pelo projeto, sem alterar body ou fontes Dark. Metadados empilham em mobile; seletores toleram nomes longos; toolbar permite quebra; topicos longos quebram linha. Sem zoom ou scale para densidade; reduced-motion respeitado.

Ajustes deliberados da referencia: texto escuro #431407 sobre o gradiente laranja para contraste; blur nao repetido em cada questao/alternativa; composicoes locais preservadas. As quatro imagens e o documento visual separado nao estavam disponiveis nesta sessao; usados os parametros textuais do prompt, sem declarar equivalencia pixel a pixel.

### Arquivos e limites

- app/globals.css: tokens, componentes semanticos e responsividade.
- app/components/ui/PageBackground.tsx, PageHeader.tsx e PremiumCard.tsx: hooks da variante light.
- app/components/ui/PremiumButton.tsx, PremiumInput.tsx, PremiumSelect.tsx e SearchableSelect.tsx: hooks de campos, acoes e popovers; dimensionamento do seletor Clean.
- app/components/questions/RichTextEditor.tsx, SubjectMultiSelect.tsx e EvaluatedTopicsInput.tsx: somente hooks visuais; handlers preservados.
- app/questoes/importar/page-client.tsx, app/questoes/nova/page-client.tsx, app/questoes/gerar-ia/page-client.tsx e app/simulados/[id]/editar/page-client.tsx: adaptacoes de JSX/classes para consumir a fonte central.

Header, Sidebar, AppShell, area do Aluno, APIs, regras de negocio, assets e dependencias nao foram alterados nesta entrega. Nenhuma migration foi criada ou alterada nesta Sprint. Sem commit, push ou deploy.

### Validacao e pendencias de aceite

TypeScript e build executados nas duas arvores. Teste visual isolado em Edge headless com componentes reais renderizados por React, textos longos e 100 cards: sem overflow horizontal nas larguras 1920, 1536, 1440, 1366, 1280, 1024, 800, 768, 430 e 375. O teste identificou e permitiu corrigir o min-width dos seletores em mobile. Comparacao isolada de estilos antes/depois: 31 elementos representativos Dark/Aluno permaneceram iguais. Fixtures e capturas ficaram em diretorio temporario, fora do repositorio.

Esses testes nao equivalem a navegacao autenticada nas rotas reais. Pendentes: homologacao visual com o shell real e referencias, dropdowns interativos, fluxo completo de IA/importacao/criacao/envio, retorno ao Simulado, estados reais de erro e medicao de memoria/performance. Os testes existentes que gravam em Supabase nao foram executados contra o ambiente remoto. A implementacao visual esta aplicada; o aceite funcional e visual integral nao esta encerrado.

## 07/09/2026 - Ajuste cirurgico de metadados e topicos

Aplicado em Sistema e main-worktree, preservando o trabalho anterior. No importador, as larguras fixas (ano 72px, banca 160px, orgao 150px, assuntos 260px, dificuldade 120px e tipo 110px) desperdicavam espaco e truncavam valores. A ordem do DOM passa a ser Tipo de questao, Banca, Orgao, Ano, Assuntos e Dificuldade, conforme solicitacao posterior do responsavel.

A familia global et-clean-meta-year/board/agency/subjects/compact dimensiona os campos dentro de et-clean-metadata-grid e et-clean-metadata-fields. Ano usa 104px; tipo e dificuldade 150px. Banca, orgao e assuntos absorvem o espaco restante com pesos 1, 1.25 e 1.6. O importador distribui seis campos em uma linha quando ha espaco; entre 680 e 1119px do proprio bloco usa duas linhas completas; abaixo disso empilha, sem zoom/scale. A ordem tambem foi harmonizada nos criadores com os campos que ja existem: nao foram inventados campos ou alterados contratos. Disciplina/Status permanecem controles separados no criador manual; no fullscreen a disciplina antecede os metadados.

A revisao tipografica encontrou espacamento de letras dos labels herdado pelos valores de Ano/Orgao. Inputs/selects e seletores principais do bloco agora usam letter-spacing normal e peso 500; em desktop, 13px. Inter foi preservada, assim como os tamanhos existentes no mobile. Heroes, metricas e tipografia fora desses blocos nao foram alterados.

Topicos: tokens --et-clean-topics-surface/border/shadow e hook et-clean-topics-panel centralizam gradiente #E8F0FF / #F3F7FF / branco, borda azul rgba(37,99,235,.52) e sombra azul discreta. et-clean-topics-label usa #1D4ED8, 12px/800. O input permanece claro com foco azul suave. O painel externo incorpora o componente sem duplicar bordas/sombras; a mensagem obrigatoria permanece vermelha e o botao Adicionar conserva sua acao laranja. EvaluatedTopicsInput nao foi alterado funcionalmente.

Arquivos desta correcao: app/globals.css; app/questoes/importar/page-client.tsx; app/questoes/nova/page-client.tsx; app/questoes/gerar-ia/page-client.tsx; app/simulados/[id]/editar/page-client.tsx; este documento e docs/INDICE_FUNCOES_SISTEMA.md.

Validacao: TypeScript e build nas duas arvores. Fixture interativa temporaria em Edge, com o JSX real de metadados do importador, componentes reais e fonte Inter local, sem API remota: larguras 1920, 1536, 1440, 1366, 1280, 1024, 768, 430 e 375 sem overflow horizontal. Valores testados: 2026; INSTITUTO CONSULPLAN, LEGALLE CONCURSOS, FUNDATEC; Prefeitura de Sao Paulo, Tribunal de Justica de Minas Gerais, Conselho Regional de Quimica da 5a Regiao; assuntos longos e multiplos. Topicos vazios, autocomplete com catalogo simulado, um/varios topicos, adicao, remocao, erro e foco passaram. A comparacao dos handlers JSX antes/depois preservou todos os eventos dos quatro consumidores. Isso nao substitui homologacao autenticada de importacao, IA e salvamento nas rotas completas.

Nenhuma migration foi criada ou alterada nesta Sprint. Nenhuma regra funcional foi alterada. Estilos novos restritos ao Admin Clean; Dark, Aluno, APIs, dados, assets, shell e botoes fora do bloco preservados. Sem commit, push ou deploy.

## 10/09/2026 - Padronizacao global de dropdowns (nenhum select nativo visivel)

Regra permanente: **controles `<select>` nativos nao sao o padrao visual final do EstudoTOP Simulados.** Interfaces Dark Premium e Clean Premium devem usar os componentes de dropdown premium compartilhados (`PremiumSimpleSelect` para listas curtas sem busca, `SearchableSelect` para listas longas ou quando busca ja e util com poucas opcoes), preservando comportamento, acessibilidade (teclado completo, `aria-haspopup`/`aria-expanded`, `role="listbox"`/`role="option"`) e tema. Cada variante segue a mesma linguagem visual ja estabelecida por `SearchableSelect`: trigger + painel customizado, nunca menu nativo do navegador/SO.

Migrados nesta entrega (Dark e Clean, conforme a pagina): `/admin/logs`, `/admin/jornadas/[id]`, `/admin/raio-x-provas/[id]` e `/nova`, `/admin/alunos`, `/admin/alunos/[id]`, `/admin/alunos/novo`, `/professor/eventos/[id]`, `/simulados`, `/simulados/novo`, `/simulados/[id]/editar`, `/admin/eventos` e `[id]`, `/assuntos` e `/importar`, `/admin/professores`, `/questoes/gerar-ia`, `QuestionTemplatePicker`. `SearchableSelect` e `PremiumSimpleSelect` ganharam suporte a `disabled`; `PremiumSimpleSelect` ganhou variante `compact` para grades densas de edicao em lote (Raio-X). Detalhamento completo (props, inventario, arquivos, exceoes documentadas) em `docs/INDICE_FUNCOES_SISTEMA.md`, secoes 19.4.1 e 19.4.2.

Regra complementar sobre inputs compostos (campo de busca com icone): o `<input>` deve ser a propria caixa visual (altura/borda/radius/padding), nunca viver dentro de um wrapper com cor de fundo propria diferente da que o CSS global de `.et-admin-dark-content` forca no proprio `<input>` — um wrapper com fundo divergente cria um retangulo visivelmente diferente atras do texto. Corrigido em `/admin/configuracoes/tentativas-cadastro` (causa raiz do defeito relatado) e `/admin/logs` (mesma causa, mesmo componente duplicado).

Nao migrado nesta entrega, com motivo individual documentado: `app/questoes/page-client.tsx` (`<select>` "Status" de edicao em lote) possui diff local pre-existente de outra frente de trabalho — alteracao evitada para nao misturar diffs de sessoes diferentes, nao por risco tecnico da migracao em si. `SimpleSelectDropdown` (ja um dropdown customizado, nunca nativo, duplicado em 4 telas) e `ActivityPremiumSelect` (idem, local a `/admin/alunos/[id]`) nao foram consolidados nesta entrega — ja nao violam a regra acima (nao sao `<select>` nativo) e a consolidacao e uma melhoria de manutenibilidade, nao de conformidade visual; prioridade de estabilidade.

Nenhuma migration foi criada ou alterada. Nenhuma regra de negocio, valor, opcao ou ordenacao de filtro foi alterada. Teste estrutural novo `tests/dropdown-standardization.spec.ts` audita a ausencia de `<select>` nativo fora da excecao documentada a cada execucao. Sem commit, push ou deploy.

## 25/09/2026 - Padrao global de Campo de Pesquisa (Dark Premium e Clean Premium)

Esta entrega formaliza como regra permanente do design system a "Regra complementar sobre inputs compostos" registrada em 10/09/2026 (linha acima) e estende a auditoria a todo o sistema, apos ela ter causado um defeito visual concreto (retangulo escuro duplicado dentro do dropdown de `SearchableSelect`) identificado durante homologacao manual.

### Causa raiz (por que o retangulo duplicado aparece)

`app/globals.css` forca, com `!important`, o fundo de qualquer `<input>`/`<select>`/`<textarea>` "nu" (sem outras classes que o protejam) dentro de `.et-admin-dark-content` para `#050b13` (e dentro de `.et-admin-dark-content .et-admin-clean-content`, o equivalente claro `#ffffff`). Um componente de busca que coloca o `<input>` (com `bg-transparent`) dentro de um `<div>` com uma cor de fundo propria e diferente (ex.: `bg-white/[0.06]` claro, ou `bg-black/30`/`bg-white/[0.04]` translucido) sempre produz dois tons visiveis: o do `<div>` (Tailwind normal, nao afetado pela regra global, que so mira tags de input) e o do `<input>` (forcado pela regra global, ignorando `bg-transparent`). Quanto mais distantes as duas cores, mais visivel o defeito.

### Padrao global — DARK PREMIUM

**Estrutura:** um unico elemento visual. O `<input>` (nunca um `<div>` ao redor dele) carrega altura, borda, `border-radius`, fundo e padding. A lupa (`lucide-react` `Search`) fica dentro de um wrapper `relative` como irmao do `<input>`, posicionada com `absolute left-3` (compacto, dropdown) ou `left-4` (campo standalone maior), `top-1/2 -translate-y-1/2`, `pointer-events-none`; o `<input>` recebe `pl-9` (compacto) ou `pl-11` (standalone) para abrir espaco. **Proibido:** um `<div>` com `bg-*`/`border`/`rounded-*` proprios envolvendo um `<input>` com `bg-transparent`.

- Standalone (barra de busca isolada, maior): `h-12 w-full rounded-2xl border border-white/[0.08] bg-[#0D1926] pl-11 pr-4 text-sm font-semibold text-white/80 outline-none transition placeholder:text-white/25 hover:border-white/[0.15] focus:border-orange-400/40 focus:ring-2 focus:ring-orange-400/[0.08]`. Referencia: `PremiumSearch` (`app/questoes/page-client.tsx`), `RevisarSearch` (`app/questoes/revisar/page-client.tsx`), `FilterInput` (`app/admin/logs/page-client.tsx`), busca inline de `/admin/configuracoes/tentativas-cadastro`, `/admin/alunos`, `/admin/jornadas`, `/admin/eventos/[id]`.
- Compacto (busca interna de um dropdown/painel ja aberto): `h-9 w-full rounded-xl border border-white/[0.09] bg-white/[0.05] pl-9 pr-3 text-sm font-semibold text-white/80 outline-none placeholder:text-white/25 focus:border-orange-500/30 focus:ring-2 focus:ring-orange-500/[0.07]` — o fundo real acaba sendo o `#050b13` forcado pela regra global, o que e esperado e correto (nao lutar contra a regra global). Referencia: `SearchableSelect` (variante `dark`, apos a correcao desta entrega), `SubjectMultiSelect` (variante `dark`), `DarkMultiDropdown` (`app/simulados/[id]/editar/page-client.tsx`, apos a correcao desta entrega). Variantes sem lupa (`SubjectFilterDropdown`/`BoardFilterDropdown`/`OrgaoFilterDropdown`/`YearFilterDropdown`/`TopicFilterDropdown` em `app/questoes/page-client.tsx` e `app/questoes/revisar/page-client.tsx`) sao equivalentes validas — a lupa e opcional no compacto quando o campo ja esta obviamente dentro de um dropdown de filtro.
- Foco: sempre `focus:border-orange-400/40` (ou `/30` no compacto) + `focus:ring-2 focus:ring-orange-400/[0.08]` (ou `/[0.07]`) — o acento institucional laranja, nunca uma cor arbitraria.
- Placeholder: `placeholder:text-white/25` a `/30` conforme o restante do card.

### Padrao global — CLEAN PREMIUM

Mesma estrutura conceitual (`<input>` unico carrega a caixa; lupa `absolute` como irmao), adaptada ao tema claro:

- Compacto (dropdown/popover): `h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400 focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-100`. Referencia: `SearchableSelect` (variante claro, apos esta correcao) e `SubjectMultiSelect` (variante claro), que ja seguia este padrao corretamente antes desta entrega — usado como referencia direta.
- O acento de foco no Clean e o mesmo par institucional (`orange-300`/`orange-100`) ja usado pelos demais campos `et-clean-field`; nao inventar uma nova cor de foco.

### Regra de reutilizacao

Novos campos de pesquisa devem reutilizar `SearchableSelect` (select pesquisavel de valor unico) ou `SubjectMultiSelect` (multi-select pesquisavel) quando o caso de uso for compativel; um novo dropdown de filtro (padrao `SubjectFilterDropdown`/`BoardFilterDropdown`) pode copiar a mesma estrutura de input localmente, pois esses componentes ja sao copias deliberadas do mesmo padrao (nao ha uma fabrica compartilhada unica para "dropdown de filtro multi-select com contagem", e criar uma agora seria refatoracao fora do escopo desta correcao). Um campo `PremiumInput` com `icon` (ex.: `/assuntos`, `/topicos`, `/bancas`, `/admin/ajuda`, `/professor/eventos/[id]`, `/admin/jornadas/[id]`, `/meu-perfil`) e uma variante valida e ja amplamente estabelecida para busca standalone com o icone ao lado do label (nao dentro do campo); nao foi unificada com o padrao "icone dentro do campo" nesta entrega porque `PremiumInput` e consumido com `icon` em mais de 25 arquivos, a maioria sem relacao com busca (icones de telefone, data, etc.) — mudar o comportamento do `icon` no componente compartilhado teria impacto amplo e nao mapeado, fora do risco aceitavel desta correcao.

### Correcoes aplicadas nesta entrega

- `app/components/ui/SearchableSelect.tsx`: removido o `<div>` com fundo proprio ao redor do campo de busca do dropdown, nas duas variantes (`dark` e claro); `<input>` passou a carregar a caixa completa (borda/radius/fundo/padding), com a lupa posicionada em `absolute`. Beneficia todos os 8+ consumidores com `dark` (`/topicos`, `/assuntos`, `/admin/alunos/[id]`, `/admin/raio-x-provas/[id]` e `/nova`, `/simulados`) e os consumidores em tema claro (Importador/Criador/Gerador de IA/editor de Simulado).
- `app/admin/eventos/[id]/ProfessorAssignmentPicker.tsx`: mesmo defeito (wrapper `bg-white/[0.04]` com `<input bg-transparent>` dentro) corrigido com a mesma tecnica.
- `app/simulados/[id]/editar/page-client.tsx`: dois pontos corrigidos — o campo "Buscar questão" do modal do Banco de Questões (wrapper `bg-[#0D1926]` com input transparente dentro, mesmo defeito de `PremiumSearch`/`RevisarSearch` porem implementado incorretamente aqui) e a busca interna de `DarkMultiDropdown` (wrapper `bg-black/30`, usado por Assuntos/Tópico/Banca/Dificuldade/Ano do mesmo modal), ambos convertidos para a mesma tecnica de caixa unica com lupa absoluta.

### Auditoria — nao alterado (sem defeito)

A varredura sistemica confirmou que a esmagadora maioria dos campos de busca do sistema ja segue o padrao correto de caixa unica (a "referencia" usada para corrigir os casos acima): `PremiumSearch`, `RevisarSearch`, `FilterInput` (`/admin/logs`), a busca de `/admin/alunos`, `/admin/alunos/[id]` (2 campos), `/admin/jornadas`, `/admin/jornadas/[id]` (campo "Buscar aluno" da listagem), `/admin/eventos/[id]` (2 campos de participantes), `/simulados`, `/questoes/importar` (busca de banca por questao), `/admin/raio-x-provas` (busca principal) e `/admin/raio-x-provas/nova` (combobox interno, com `bg-[#07111F]` no wrapper — cor praticamente identica ao `#050b13` forcado pela regra global, sem contraste visivel; mantido sem alteracao por nao haver defeito real, evitando substituicao mecanica). `EvaluatedTopicsInput` (campo de tópicos avaliados) ja usa a tecnica de caixa unica (sem wrapper) e nao foi alterado.

Nenhuma migration foi criada ou alterada nesta entrega. Nenhuma regra de busca, debounce, consulta, filtro, paginacao ou selecao foi alterada — apenas classes visuais dos campos identificados. Sem commit, push ou deploy.
