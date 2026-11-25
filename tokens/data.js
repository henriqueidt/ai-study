// Training corpora and sample inputs.
// The PT and EN texts say the same thing, so tokenizers trained on each can be compared fairly.

const PT = `Os modelos de linguagem não leem texto da mesma forma que nós. Antes de qualquer coisa, o texto é quebrado em pedaços menores chamados tokens. Um token pode ser uma palavra inteira, um pedaço de uma palavra, um sinal de pontuação ou até um único byte. O modelo só enxerga números: cada token vira um número inteiro dentro de um vocabulário fixo.
Por que não usar letras? Porque as sequências ficariam muito longas, e o modelo gastaria muito esforço para entender que algumas letras juntas formam uma palavra. Por que não usar palavras inteiras? Porque o vocabulário ficaria enorme e qualquer palavra nova, um nome próprio ou um erro de digitação seria desconhecido. Os tokens são um meio-termo entre as duas coisas.
O algoritmo mais comum para criar esse vocabulário se chama codificação por pares de bytes. Ele começa com os bytes e, em cada passo, junta o par de vizinhos que aparece mais vezes no texto de treino. Depois de muitos passos, palavras comuns viram um único token, e palavras raras continuam quebradas em vários pedaços.
Isso tem consequências práticas. O tamanho da janela de contexto é medido em tokens, não em palavras. O preço de uma chamada para a API também é cobrado por token de entrada e por token de saída. E a velocidade da resposta depende de quantos tokens o modelo precisa gerar, porque ele gera um token de cada vez.
Outra consequência é que o mesmo texto pode custar quantidades diferentes de tokens dependendo da língua. Se o tokenizer foi treinado principalmente com textos em inglês, as palavras em português tendem a ser quebradas em mais pedaços. Acentos também pesam, porque letras como á, ç, ã e é ocupam dois bytes em UTF-8.
Números são outro caso curioso. Um número grande pode ser quebrado em pedaços estranhos, e isso ajuda a explicar por que os modelos às vezes erram contas simples. Código fonte, espaços em branco e emojis também têm seus próprios padrões de tokenização.
Quando você escreve um prompt, vale a pena lembrar que o modelo vê uma lista de números, e não as palavras que você digitou. Entender os tokens ajuda a estimar custos, a caber no contexto e a entender alguns comportamentos estranhos dos modelos.
Para aprender, o melhor é experimentar: escreva frases, troque a língua, adicione números e emojis, e observe como a quantidade de tokens muda. Quanto mais o texto se parece com o texto de treino, menos tokens ele usa.`;

const EN = `Language models do not read text the same way we do. Before anything else, the text is broken into smaller pieces called tokens. A token can be a whole word, a piece of a word, a punctuation mark or even a single byte. The model only sees numbers: each token becomes an integer inside a fixed vocabulary.
Why not use letters? Because the sequences would get very long, and the model would spend a lot of effort learning that some letters together form a word. Why not use whole words? Because the vocabulary would be huge and any new word, a proper name or a typo would be unknown. Tokens are a middle ground between the two.
The most common algorithm to build this vocabulary is called byte pair encoding. It starts with the bytes and, at each step, joins the pair of neighbors that appears most often in the training text. After many steps, common words become a single token, and rare words stay broken into several pieces.
This has practical consequences. The size of the context window is measured in tokens, not in words. The price of an API call is also charged per input token and per output token. And the speed of the answer depends on how many tokens the model needs to generate, because it generates one token at a time.
Another consequence is that the same text can cost a different number of tokens depending on the language. If the tokenizer was trained mostly on English text, Portuguese words tend to be broken into more pieces. Accents also weigh in, because letters like á, ç, ã and é take two bytes in UTF-8.
Numbers are another curious case. A large number can be broken into strange pieces, and that helps explain why models sometimes get simple math wrong. Source code, whitespace and emojis also have their own tokenization patterns.
When you write a prompt, it is worth remembering that the model sees a list of numbers, not the words you typed. Understanding tokens helps you estimate costs, fit in the context and understand some strange behaviors of models.
To learn, the best thing is to experiment: write sentences, switch the language, add numbers and emojis, and watch how the number of tokens changes. The more the text looks like the training text, the fewer tokens it uses.`;

const CORPORA = {
  mix: { label: "Mixed (PT + EN)", text: PT + "\n" + EN },
  en:  { label: "English only",       text: EN },
  pt:  { label: "Portuguese only",    text: PT },
};

const SAMPLES = {
  "PT sentence": "O modelo gera um token de cada vez, então respostas longas demoram mais.",
  "Same in EN": "The model generates one token at a time, so long answers take longer.",
  "Rare word": "inconstitucionalissimamente",
  "Numbers": "2 + 2 = 4, but 123456789 × 987654321 = 121932631112635269",
  "Emojis": "Deployed 🚀🎉 no bugs 🐛❌",
  "Code": "function sum(a, b) {\n    return a + b;\n}",
};
