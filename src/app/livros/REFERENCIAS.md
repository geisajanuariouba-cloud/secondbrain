# Biblioteca pessoal — revisão de 2027

## Referências públicas consultadas (01/01/2027)
- [Ziggur, site oficial](https://www.ziggur.app/): biblioteca em prateleiras, cronômetro, insights de voz, objetivos, relatórios, comunidade e recompensas. As capturas de produto mostram a home com calendário e arco semanal, estante de madeira com capas/lombadas, cronômetro escuro, insights em cartões e calendário de relatórios.
- [App Store Brasil](https://apps.apple.com/br/app/ziggur-organize-suas-leituras/id6760080292): histórico público inclui posição, livro 3D, filtros e grade, favoritos, meia estrela, páginas/percentual, sessões livres, áudio ambiente, fotos, pastas, palavras, conquistas e personalização.
- [Google Play](https://play.google.com/store/apps/details?id=com.ziggur.app&hl=pt_BR): complementa progresso, calendário, recompensas por nível e objetos para estante.

A implementação é original e utiliza tokens da identidade Second Brain. Não redistribui imagens, marca, código ou ativos Ziggur. Não depende da conta ou do serviço Ziggur.

## Funcionalidades implementadas
- Início com meta de minutos, calendário semanal, sequência real, progresso anual, leitura atual e sessões recentes.
- Biblioteca com prateleira visual, capas/lombadas, inclinação e livro deitado, ordem interativa, grade, buscas, filtros, ordenação, favoritos, rating de meia estrela, edição, arquivamento reversível, contracapa 3D, sinopse, gênero, formato, ISBN. Cadastro manual, busca voluntária no catálogo público Open Library, upload de foto e leitura de código ISBN conforme suporte do navegador.
- Cronômetro persistente com pausa/retomada, modo livre/foco, sons ambientais procedurais sem música; registro manual, progresso por página ou percentual, fechamento e exportação de imagem de resumo.
- Insights com texto/áudio local curto/foto, pastas, favoritos, pesquisa e edição; durante a sessão é possível acessar as notas sem encerrar. Ditado opcional utiliza reconhecimento de voz do navegador somente após consentimento específico. Palavras com significados/traduções e links voluntários a dicionário/tradutor.
- Relatórios semana/mês/ano, calendário, histórico e totais derivados das sessões reais.
- Perfil privado com níveis, XP, pontos de decoração exclusivamente virtuais, conquistas, meta anual, recompensa semanal fixa, favoritos, customização da home e exportação local JSON. Exemplo sintético explicitamente isolado; não grava na conta.
- Preservação da chave livros-data e estrutura de livros. Novos dados na chave livros-leitura-v1. Não há migração destrutiva; status legados são interpretados, não regravados automaticamente. Se a leitura inicial falhar, novas gravações são bloqueadas.

## Limites honestos
O app web pessoal não possui os serviços de terceiros do Ziggur: feed com usuários reais, ranking comunitário, comunicação social/Match, recompensas materiais ou doação de livros, assinatura, widgets/Live Activities nativos, bloqueio de outros aplicativos ou funcionalidade offline nativa além do armazenamento do navegador. Não se alega que essas funções existam. A leitura de capa/lombada por visão computacional e organização por IA não são conectadas; há cadastro/ISBN/foto/transcrição nativa opcional e registro estruturado local. O scanner de código e microfone/ditado dependem de APIs/permissões do navegador. A consulta ou tradução abre serviço externo somente por solicitação explícita. A ação Kindle anterior apontava para rota ausente no repositório e não é apresentada como integração funcional. Não existem compras ou custos novos.

## Verificação
Modelo testado com dados sintéticos, incluindo status legados, preservação de campos, duração com pausa, páginas/limite, períodos, sequência, ordenação e recompensas. TypeScript verificado em memória com host virtual no checkout existente, zero diagnósticos (incluindo projeto). Build e teste visual responsivo em checkout separado antes de promover produção.

## Cadastro de livros por foto (01/01/2027)
- OCR Tesseract.js 6.0.1 autocontido no navegador, com dados de idioma português e inglês empacotados na compilação. A foto não é enviada ao catálogo. Somente termos reconhecidos ou ISBN são consultados no Open Library já utilizado. A câmera exige ação/permissão explícita e é encerrada ao sair da captura.
- ISBN com dígito verificador válido pesquisa a edição exata; título e autor claramente reconhecidos podem cadastrar a obra. Resultados ambíguos exigem seleção; número mediano de páginas é marcado como aproximado, sem atribuir ISBN falso. Duplicatas por ISBN equivalente ou título/autor são evitadas. Cadastro manual é preservado.
- Distribuição OCR: Tesseract.js e Tesseract.js-core Apache 2.0; modelos de idioma empacotados via @tesseract.js-data; arquivos de licença do motor publicados com os recursos locais. Sem servidor de OCR, novos serviços pagos ou envio da imagem.
- Tipografia da interface usa Arial/Helvetica Neue e var(--display-font), como a identidade do Second Brain.

## Revisão imersiva e catálogo (01/01/2027)
- A referência visual foi conferida nas cinco capturas oficiais: prateleiras contínuas com lombadas e capas, home com círculos dos dias e arco de meta, timer em tela cheia, cartões de insights e relatório de linha. A implementação usa os tokens e Arial do Second Brain (não cores, fontes, código ou imagens do Ziggur).
- A estante distribui livros conforme largura real, altura e número de páginas, com lombadas, capas, inclinação e livro deitado; ordenação por arrastar ou selecionar origem/destino, posição e tamanhos, três acabamentos e objetos virtuais. Abertura/virada 3D e interação sonora artesanal com controle de silêncio; movimento reduzido respeitado. As notas e histórico existentes foram preservados. Exemplo sintético explicitamente isolado.
- Catálogo internacional Open Library com busca por título, autor ou ISBN, paginação e seleção de edição; busca prioriza a edição no idioma português quando disponível sem excluir os demais. ISBN pesquisado pela edição exata, capa do catálogo em resolução alta, e opção de buscar capas originais ausentes. Só preenche capa faltante ou inválida com correspondência verificável, não toca na capa válida nem usa a fotografia de identificação como capa. Nem toda edição ou capa publicada está disponível.
- Meta diária, alternância do arco diário/semanal, gráfico de tempo por período, sessões, cartões de insights, microinterações e sons originais sem música. As funções que exigem a infraestrutura comunitária/material ou recursos nativos do Ziggur não são simuladas.
- Referência de API: https://openlibrary.org/dev/docs/api/search e edições públicas por obra. Não há novo serviço pago, credencial ou transmissão das fotos pessoais.
