# Central de Ocorrências — demonstração

Versão de apresentação do painel interno de ocorrências: indicadores da conferência de notas,
Central de Comando (fila de comandos para o RPA) e Auditoria de acessos.

**Tudo aqui é fictício.** Não há servidor, banco de dados nem robô de verdade: o arquivo
`static/demo.js` simula o servidor dentro do navegador e um robô que processa a fila em poucos segundos.
O que você faz na página some ao recarregar.

## Como usar
Abra o site e entre com um destes usuários (senha `demo`):

| Usuário | Nível | O que vê |
|---|---|---|
| `adm` | Administrador | Tudo, inclusive Auditoria, edição e reenvio de comandos |
| `membro` | Membro | Visão Geral e Central de Comando (envia comandos) |
| `visualizador` | Visualizador | Só consulta |

## Publicação
Site estático servido pelo GitHub Pages a partir da raiz da branch `main`.
