export interface SampleTranscript {
  id: 'educational' | 'entertainment';
  label: string;
  description: string;
  videoUrlOrTitle: string;
  transcriptText: string;
}

export const SAMPLE_TRANSCRIPTS: SampleTranscript[] = [
  {
    id: 'educational',
    label: 'Exemplo Educacional',
    description: 'Tutorial com passos práticos (ativa Pontos de Ação)',
    videoUrlOrTitle: 'Como Estruturar um Sistema de Conteúdo Orgânico que Converte (Guia 2026)',
    transcriptText: `00:00 Fala pessoal! Hoje eu vou mostrar o método exato que usamos para transformar um único vídeo longo por semana em 12 peças de conteúdo distribuídas entre YouTube, LinkedIn, Instagram e blog, sem precisar gravar todos os dias.
01:18 O primeiro erro da maioria dos criadores é começar pela rede social errada. Antes de abrir a câmera, você precisa definir o tema-âncora da semana baseado em uma dor real que seus clientes perguntam no suporte ou nos comentários.
02:45 Passo número um: mapeie três perguntas recorrentes da sua audiência e escolha a que gera maior impacto financeiro ou economia de tempo. Essa pergunta vira o título do vídeo principal de 12 a 15 minutos.
04:12 No minuto quatro, entramos na estrutura de roteiro em blocos. Divida o vídeo em gancho de 30 segundos, contexto do problema, três pilares práticos com exemplo real e resumo final. Isso facilita muito os cortes depois.
05:50 Agora olha esse detalhe de produção: sempre faça uma pausa de dois segundos antes de mudar de tópico e diga uma frase completa de transição. Quando você for editar os Shorts ou Reels, esse corte limpo economiza horas na ilha de edição.
07:30 Depois de publicar o vídeo longo, pegue a transcrição completa e identifique os momentos em que você deu uma definição forte ou quebrou um mito. Esses três trechos de 45 segundos viram seus vídeos curtos da semana.
09:15 Para o LinkedIn e para o blog, nunca copie o roteiro falado palavra por palavra. Pegue o mesmo raciocínio, organize em subtítulos H2 escaneáveis, adicione um checklist de implementação e publique um artigo aprofundado em até 48 horas.
11:05 Um truque que dobrou nosso alcance orgânico foi transformar os cinco maiores erros citados no meio do vídeo em um carrossel de 7 lâminas no Instagram, usando a mesma linguagem direta que a audiência usa nos comentários.
12:40 Por fim, meça apenas duas métricas nos primeiros 30 dias: retenção média nos primeiros 60 segundos dos vídeos curtos e cliques qualificados vindos dos artigos de blog. Ajuste o próximo tema-âncora com base no que reteve melhor.
14:10 Então resumindo o plano para aplicar ainda hoje: escolha uma dúvida real, grave em blocos independentes, extraia três cortes com gancho forte, publique um artigo estruturado e feche com um carrossel prático.`,
  },
  {
    id: 'entertainment',
    label: 'Exemplo Entretenimento',
    description: 'Vlog de viagem sem caráter instrutivo (omite Pontos de Ação)',
    videoUrlOrTitle: 'Um Fim de Semana Perdido em Lisboa Sem Roteiro',
    transcriptText: `00:00 Bom dia direto de Lisboa! Acordei às seis da manhã achando que ia ver o nascer do sol vazio no miradouro, mas quando cheguei lá já tinha uma fila enorme de turistas com tripé e café na mão.
01:12 Acabei desistindo da foto perfeita e fui caminhando sem rumo pelas ruas de Alfama. Tem alguma coisa muito boa em se perder nessas ladeiras antes da cidade acordar de verdade, só ouvindo o barulho distante do elétrico passando.
02:38 Parei numa padaria minúscula de esquina onde o senhor atrás do balcão nem olhou para o meu celular, só apontou para uma bandeja recém-saída do forno. Comi dois pastéis de nata ainda quentes em pé no balcão mesmo.
04:05 À tarde o plano era ir até Belém, mas começou uma ventania absurda perto do Tejo que quase levou meu boné embora. Entrei num café antigo para esperar o tempo melhorar e fiquei quase duas horas lendo e vendo o pessoal passar.
05:44 Quando o sol voltou a aparecer lá pelas cinco horas, fui até a beira do rio ouvir um músico de rua tocando violão. Ficou todo mundo sentado na escadaria de pedra em silêncio, parecia cena de filme.
07:18 Na volta tentei pegar o famoso bonde 28, mas estava tão lotado que parecia metrô em horário de pico. Resolvi voltar a pé mesmo subindo tudo, e minhas pernas já estão pedindo socorro.
08:50 Jantei num restaurante familiar escondido num beco sem placa nenhuma na porta. Pedi o prato do dia sem entender metade do que o garçom falou rápido, e foi simplesmente a melhor refeição da viagem inteira.
10:25 Fechei a noite olhando as luzes da ponte refletidas na água, pensando em como os dias sem roteiro fixo acabam sendo os que a gente mais lembra quando volta para casa. Amanhã cedo pego o trem para o Porto, me desejem sorte com a mala!`,
  },
];
