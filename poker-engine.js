/**
 * poker-engine.js
 * Motor lógico para geração de cartas, cenários de treino, cálculo de outs,
 * classificação de textura de mesa e lógica de EV / CBET.
 */

// Constantes do Baralho
const SUITS = [
  { char: '♠', name: 'spades', symbol: 's', color: 'black', html: '&spades;' },
  { char: '♥', name: 'hearts', symbol: 'h', color: 'red', html: '&hearts;' },
  { char: '♦', name: 'diamonds', symbol: 'd', color: 'red', html: '&diams;' },
  { char: '♣', name: 'clubs', symbol: 'c', color: 'black', html: '&clubs;' }
];

const RANKS = [
  { char: '2', val: 2 },
  { char: '3', val: 3 },
  { char: '4', val: 4 },
  { char: '5', val: 5 },
  { char: '6', val: 6 },
  { char: '7', val: 7 },
  { char: '8', val: 8 },
  { char: '9', val: 9 },
  { char: 'T', val: 10 },
  { char: 'J', val: 11 },
  { char: 'Q', val: 12 },
  { char: 'K', val: 13 },
  { char: 'A', val: 14 }
];

// Mapeamento de cenários do Treino 2
const SCENARIO_TABLE = {
  gutter: {
    name: 'Gutter (Broca para sequência)',
    outs: 4,
    flopProb: 16,
    turnProb: 8,
    desc: 'Você precisa de exatamente uma carta específica no meio para completar sua sequência.'
  },
  overcards: {
    name: 'Overcards (Duas cartas maiores que a mesa)',
    outs: 6,
    flopProb: 24,
    turnProb: 12,
    desc: 'Suas duas cartas da mão são maiores que todas as cartas da mesa. Fazer um par de Ases ou Reis costuma te dar a melhor mão.'
  },
  oesd: {
    name: 'Open-Ended Straight Draw (Sequência aberta)',
    outs: 8,
    flopProb: 32,
    turnProb: 16,
    desc: 'Você tem quatro cartas seguidas e pode completar a sequência nas duas pontas (ex: 7, 8, 9, T precisa de 6 ou J).'
  },
  flush_draw: {
    name: 'Flush Draw (Quatro cartas do mesmo naipe)',
    outs: 9,
    flopProb: 36,
    turnProb: 18,
    desc: 'Você e a mesa somam 4 cartas do mesmo naipe. Qualquer outra carta deste naipe te dará um Flush (cor).'
  },
  combo_draw: {
    name: 'Combo Draw (Flush Draw + Sequência aberta)',
    outs: 15,
    flopProb: 60,
    turnProb: 30,
    desc: 'Uma mão monstra no flop. Você tem Flush Draw combinado com uma Sequência Aberta, totalizando 15 outs.'
  }
};

// Gerador de cartas aleatórias
class Card {
  constructor(rank, suit) {
    this.rank = rank; // Objeto de RANKS
    this.suit = suit; // Objeto de SUITS
  }

  get string() {
    return this.rank.char + this.suit.symbol;
  }

  get html() {
    const colorClass = this.suit.color === 'red' ? 'card-red' : 'card-black';
    return `<div class="poker-card ${colorClass}" data-rank="${this.rank.char}" data-suit="${this.suit.symbol}">
              <div class="card-corner top-left">
                <span class="card-rank">${this.rank.char}</span>
                <span class="card-suit">${this.suit.char}</span>
              </div>
              <div class="card-center">${this.suit.char}</div>
              <div class="card-corner bottom-right">
                <span class="card-rank">${this.rank.char}</span>
                <span class="card-suit">${this.suit.char}</span>
              </div>
            </div>`;
  }
}

// Cria um baralho limpo e embaralhado
function getShuffledDeck() {
  const deck = [];
  for (const r of RANKS) {
    for (const s of SUITS) {
      deck.push(new Card(r, s));
    }
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Cria cenários de Outs de forma garantida para garantir consistência pedagógica.
 * @param {string} type Tipo do cenário ('gutter', 'overcards', 'oesd', 'flush_draw', 'combo_draw')
 * @param {string} stage Momento ('flop' ou 'turn')
 */
function generateScenario(type, stage) {
  const suits = [...SUITS];
  // Embaralhar naipes para variedade
  suits.sort(() => Math.random() - 0.5);

  const mainSuit = suits[0];
  const sideSuit = suits[1];
  const otherSuit1 = suits[2];
  const otherSuit2 = suits[3];

  let hand = [];
  let board = [];
  let explanation = '';

  switch (type) {
    case 'flush_draw': {
      // Hero: 2 cartas do mainSuit
      // Board: 2 cartas do mainSuit, outras de naipes diferentes
      const ranks = [14, 13, 11, 9, 8, 6, 5, 3].sort(() => Math.random() - 0.5);
      
      hand = [
        new Card(RANKS.find(r => r.val === ranks[0]), mainSuit),
        new Card(RANKS.find(r => r.val === ranks[1]), mainSuit)
      ];

      board = [
        new Card(RANKS.find(r => r.val === ranks[2]), mainSuit),
        new Card(RANKS.find(r => r.val === ranks[3]), mainSuit),
        new Card(RANKS.find(r => r.val === ranks[4]), sideSuit)
      ];

      if (stage === 'turn') {
        board.push(new Card(RANKS.find(r => r.val === ranks[5]), otherSuit1));
      }

      explanation = `Você tem 2 cartas de ${mainSuit.char} e a mesa tem 2 cartas de ${mainSuit.char}. Restam 9 cartas de ${mainSuit.char} no baralho (13 no total - 4 visíveis = 9 outs). Qualquer uma delas completa seu Flush.`;
      break;
    }

    case 'oesd': {
      // Sequência aberta: ex: 7, 8 na mão e 9, T na mesa
      // Evitar que haja flush draw para não confundir com combo draw
      const base = Math.floor(Math.random() * 5) + 4; // Ranks de 4 a 8 (para caber sequência)
      // Exemplo se base=5 (carta 5): Sequência será 5, 6, 7, 8.
      // Hero: 6, 7. Board: 5, 8, K (diferentes naipes)
      const r5 = RANKS.find(r => r.val === base);
      const r6 = RANKS.find(r => r.val === base + 1);
      const r7 = RANKS.find(r => r.val === base + 2);
      const r8 = RANKS.find(r => r.val === base + 3);
      const rHigh = RANKS.find(r => r.val === 13); // K

      hand = [
        new Card(r6, sideSuit),
        new Card(r7, mainSuit)
      ];

      board = [
        new Card(r5, otherSuit1),
        new Card(r8, otherSuit2),
        new Card(rHigh, sideSuit)
      ];

      if (stage === 'turn') {
        board.push(new Card(RANKS.find(r => r.val === 2), otherSuit1));
      }

      explanation = `Você tem uma Sequência Aberta (OESD) com as cartas ${r5.char}-${r6.char}-${r7.char}-${r8.char}. Qualquer ${RANKS.find(r => r.val === base - 1).char} ou ${RANKS.find(r => r.val === base + 4).char} completa sua sequência. Existem 4 de cada no baralho, totalizando 8 outs.`;
      break;
    }

    case 'gutter': {
      // Broca/Gutshot: ex: 5, 7 na mão e 8, 9 na mesa (precisa de 6)
      const base = Math.floor(Math.random() * 5) + 4; // Ranks de 4 a 8
      const r5 = RANKS.find(r => r.val === base);
      const r6 = RANKS.find(r => r.val === base + 1); // A broca!
      const r7 = RANKS.find(r => r.val === base + 2);
      const r8 = RANKS.find(r => r.val === base + 3);
      const r9 = RANKS.find(r => r.val === base + 4);
      const rHigh = RANKS.find(r => r.val === 14); // A

      hand = [
        new Card(r5, sideSuit),
        new Card(r7, mainSuit)
      ];

      board = [
        new Card(r8, otherSuit1),
        new Card(r9, otherSuit2),
        new Card(rHigh, sideSuit)
      ];

      if (stage === 'turn') {
        board.push(new Card(RANKS.find(r => r.val === 2), otherSuit1));
      }

      explanation = `Você tem uma Broca (Gutter). Suas cartas são ${r5.char}-${r7.char} e o bordo tem ${r8.char}-${r9.char}. Você precisa de exatamente um ${r6.char} para completar sua sequência. Existem 4 cartas de valor ${r6.char} no baralho, portanto você tem 4 outs.`;
      break;
    }

    case 'overcards': {
      // Hero com A, K. Mesa com cartas baixas (ex: 8, 5, 2)
      // Hero tem 6 outs (3 Ases e 3 Reis restantes)
      hand = [
        new Card(RANKS.find(r => r.char === 'A'), mainSuit),
        new Card(RANKS.find(r => r.char === 'K'), sideSuit)
      ];

      board = [
        new Card(RANKS.find(r => r.char === '8'), otherSuit1),
        new Card(RANKS.find(r => r.char === '5'), otherSuit2),
        new Card(RANKS.find(r => r.char === '2'), sideSuit)
      ];

      if (stage === 'turn') {
        board.push(new Card(RANKS.find(r => r.char === '3'), otherSuit1));
      }

      explanation = `Suas duas cartas (${hand[0].char} e ${hand[1].char}) são maiores do que todas as cartas da mesa (Overcards). Para acertar o par maior e potencialmente vencer a mão, você precisa de um As ou um Rei. Restam 3 Ases e 3 Reis no baralho, totalizando 6 outs.`;
      break;
    }

    case 'combo_draw': {
      // Flush Draw + OESD
      // Hero: 8h, 9h. Board: Th, Jh, 2c
      // Outs: 9 de copas + 6 de sequência (Q e 7 que não sejam de copas) = 15 outs.
      const base = 7; // 7, 8, 9, T, J
      const r7 = RANKS.find(r => r.val === base);
      const r8 = RANKS.find(r => r.val === base + 1);
      const r9 = RANKS.find(r => r.val === base + 2);
      const rT = RANKS.find(r => r.val === base + 3);
      const rJ = RANKS.find(r => r.val === base + 4);

      hand = [
        new Card(r8, mainSuit),
        new Card(r9, mainSuit)
      ];

      board = [
        new Card(rT, mainSuit),
        new Card(rJ, mainSuit),
        new Card(RANKS.find(r => r.val === 2), sideSuit)
      ];

      if (stage === 'turn') {
        board.push(new Card(RANKS.find(r => r.val === 3), otherSuit1));
      }

      explanation = `Monstro! Você tem um Flush Draw e uma Sequência Aberta juntos (Combo Draw). Suas cartas de Copas completam o flush (9 outs), e as cartas de sequência (${r7.char} ou ${rJ.val + 1 === 14 ? 'A' : RANKS.find(r => r.val === base + 5).char}) que não são de Copas adicionam mais 6 outs. Total: 15 outs.`;
      break;
    }
  }

  const tableData = SCENARIO_TABLE[type];
  const correctProb = stage === 'flop' ? tableData.flopProb : tableData.turnProb;

  return {
    type,
    typeName: tableData.name,
    stage,
    hand,
    board,
    outs: tableData.outs,
    probability: correctProb,
    explanation
  };
}

// Retorna um cenário aleatório dos 5 disponíveis
function generateRandomScenario() {
  const types = ['gutter', 'overcards', 'oesd', 'flush_draw', 'combo_draw'];
  const stages = ['flop', 'turn'];
  const randomType = types[Math.floor(Math.random() * types.length)];
  const randomStage = stages[Math.floor(Math.random() * stages.length)];
  return generateScenario(randomType, randomStage);
}

/**
 * Geração de cenários para o Treino 3 (Pot Odds & EV)
 * @param {string} mode 'easy' ou 'hard'
 */
function generateEVScenario(mode) {
  // Pega um cenário base do poker-engine
  const base = generateRandomScenario();
  
  // Define tamanhos de pote e apostas realistas
  // Pote de 50 a 300 fichas
  const potSizes = [60, 80, 100, 120, 150, 200, 240, 300];
  const pot = potSizes[Math.floor(Math.random() * potSizes.length)];
  
  // Tipos de apostas do vilão: 1/4 pot, 1/3 pot, 1/2 pot, 2/3 pot, pot inteiro
  // Vamos calcular calls que deem decisões interessantes próximas ou distantes da equidade.
  const betFractions = [0.25, 0.33, 0.5, 0.75, 1.0];
  const fraction = betFractions[Math.floor(Math.random() * betFractions.length)];
  
  const opponentBet = Math.round(pot * fraction);
  // O pote total antes do nosso call passa a ser: pot + aposta do vilão
  const currentPot = pot + opponentBet;
  const callAmount = opponentBet;
  
  // Pot Odds = Call / (Pote Atual + Call)
  const potOddsPercent = Math.round((callAmount / (currentPot + callAmount)) * 100);
  const heroEquity = base.probability; // Equidade direta da nossa tabela
  
  const isEVPositive = heroEquity > potOddsPercent;

  return {
    baseScenario: base,
    mode,
    pot: currentPot,
    call: callAmount,
    equity: heroEquity,
    potOdds: potOddsPercent,
    isEVPositive, // true para +EV, false para -EV
    explanation: `
      1. **Sua Equidade (Probabilidade):** **${heroEquity}%** (baseado em ${base.outs} outs no ${base.stage === 'flop' ? 'Flop' : 'Turn'}).
      2. **Preço do Call:** Você deve pagar **$${callAmount}** para tentar ganhar um pote total de **$${currentPot + callAmount}** (Pote de $${currentPot} + seu Call de $${callAmount}).
      3. **Pot Odds:** $${callAmount} / $${currentPot + callAmount} = **${potOddsPercent}%**.
      4. **Decisão:** Como sua probabilidade de acertar (${heroEquity}%) é ${isEVPositive ? 'MAIOR' : 'MENOR'} que as Pot Odds (${potOddsPercent}%), pagar esta aposta é **${isEVPositive ? '+EV (Lucrativo a longo prazo)' : '-EV (Prejuízo a longo prazo)'}**.
    `
  };
}

/**
 * Geração de cenários de Textura de Mesa (Treino 4)
 */
function generateTextureScenario() {
  const deck = getShuffledDeck();
  const stages = ['flop', 'turn'];
  const stage = stages[Math.floor(Math.random() * stages.length)];
  
  // Vamos selecionar 3 ou 4 cartas da mesa
  const count = stage === 'flop' ? 3 : 4;
  const board = deck.slice(0, count);

  // Análise da textura
  const suitsCount = {};
  const ranksCount = {};
  const rankValues = [];

  for (const card of board) {
    suitsCount[card.suit.symbol] = (suitsCount[card.suit.symbol] || 0) + 1;
    ranksCount[card.rank.char] = (ranksCount[card.rank.char] || 0) + 1;
    rankValues.push(card.rank.val);
  }

  // Ordenar valores das cartas
  rankValues.sort((a, b) => a - b);

  // 1. Pareamento (Paired vs Unpaired)
  const maxRankFreq = Math.max(...Object.values(ranksCount));
  const isPaired = maxRankFreq >= 2;

  // 2. Cores / Naipes (Monotone vs Two-tone vs Rainbow)
  const maxSuitFreq = Math.max(...Object.values(suitsCount));
  let suitType = 'rainbow';
  if (maxSuitFreq === count) {
    suitType = 'monotone';
  } else if (maxSuitFreq === 3 || (count === 4 && maxSuitFreq === 2 && Object.keys(suitsCount).length === 2)) {
    suitType = 'twotone'; // 2 ou 3 do mesmo naipe
  } else if (maxSuitFreq === 2) {
    suitType = 'twotone';
  }

  // 3. Conectividade (Wet vs Dry)
  // Definimos conectividade baseada em gaps. Se houver cartas muito próximas (diferença de 1 ou 2), ou se for monotone/twotone com cartas conectadas.
  // Regra simplificada para iniciantes:
  // Se for Monotone -> Wet.
  // Se houver cartas conectadas (ex: diferença entre maior e menor carta for <= 4 em qualquer grupo de 3 cartas) -> Wet.
  // Se as cartas forem muito espalhadas (ex: A, 8, 2 ou K, 7, 3) e Rainbow/Twotone de cartas baixas desconexas -> Dry.
  let isWet = false;
  if (maxSuitFreq >= 3) {
    isWet = true; // Monocromático ou 3 cartas do mesmo naipe é molhado
  } else {
    // Verificar se há 3 cartas que podem fazer sequência (gaps pequenos)
    // Para 3 cartas, se a diferença entre Max e Min for <= 4, ex: 7, 9, T (Max 10, Min 7, diff 3) - OESD/Gutter
    if (count === 3) {
      if (rankValues[2] - rankValues[0] <= 4 && !isPaired) {
        isWet = true;
      }
    } else {
      // Para 4 cartas, verificar qualquer subgrupo de 3
      const sub1 = rankValues[2] - rankValues[0];
      const sub2 = rankValues[3] - rankValues[1];
      if ((sub1 <= 4 || sub2 <= 4) && !isPaired) {
        isWet = true;
      }
    }
  }

  // Se tiver um par na mesa (ex: A, A, 3) e for rainbow, é considerado seco na teoria de poker (bordo pareado e seco)
  // Mas para iniciantes, vamos classificar texturas de forma muito direta.
  const texture = isWet ? 'wet' : 'dry';

  // Descrição pedagógica
  let explanation = `O bordo é **${stage === 'flop' ? 'Flop' : 'Turn'}** com as cartas ${board.map(c => c.rank.char + c.suit.char).join(' ')}. <br>`;
  explanation += `* **Estrutura de Pares:** ${isPaired ? 'Contém par(es) na mesa (Pareado).' : 'Não contém pares (Não Pareado).'}<br>`;
  
  let suitDesc = '';
  if (suitType === 'monotone') suitDesc = 'Monocromático (Todas as cartas do mesmo naipe, abrindo flush direto).';
  else if (suitType === 'twotone') suitDesc = 'Bicolor (Duas cartas do mesmo naipe, possibilitando Flush Draw).';
  else suitDesc = 'Arco-Íris (Sem flush draws possíveis no momento).';
  explanation += `* **Naipes:** ${suitDesc}<br>`;

  explanation += `* **Conectividade:** ${isWet ? 'Altamente Conectado (Muitas chances de sequência ou flush na mesa).' : 'Desconectado/Seco (Poucos ou nenhum draw de sequência ativo).'}`;

  return {
    board,
    stage,
    isPaired,
    suitType, // 'monotone' | 'twotone' | 'rainbow'
    texture, // 'wet' | 'dry'
    explanation
  };
}

/**
 * Treinamento 5 - Cenários de CBET (Pre-programmed high education value)
 */
const CBET_SCENARIOS = [
  {
    id: 1,
    heroHand: ['A♦', 'K♠'],
    board: ['A♥', '7♣', '2♦'],
    context: 'Você deu raise do UTG pré-flop, e apenas o Big Blind pagou. O Flop vem seco com um Ás.',
    options: [
      { text: 'Não Cbetar (Mesa / Check)', correct: false },
      { text: 'Cbet Pequena (Aposta de 25% a 33% do Pote)', correct: true, feedback: 'Correto! Em bordos extremamente secos e estáticos como A-7-2, você tem grande vantagem de range e quer apostar alto volume com tamanho pequeno para obter valor de ases piores, mãos como 7x, pocket pairs e bluffs baratos.' },
      { text: 'Cbet Grande (Aposta de 66% a 75% do Pote)', correct: false }
    ],
    explanation: 'Em bordos secos e desconectados com um Ás (A-7-2 rainbow), o range do agressor tem ampla vantagem. Cbetar pequeno com alta frequência é a estratégia ideal recomendada pelo GTO.'
  },
  {
    id: 2,
    heroHand: ['Q♦', 'J♦'],
    board: ['9♦', '8♦', '2♠'],
    context: 'Você deu raise do Button pré-flop, o Big Blind pagou. O Flop traz um Combo Draw excelente para você.',
    options: [
      { text: 'Não Cbetar (Mesa / Check)', correct: false },
      { text: 'Cbet Pequena (Aposta de 25% a 33% do Pote)', correct: false },
      { text: 'Cbet Grande (Aposta de 66% a 75% do Pote)', correct: true, feedback: 'Perfeito! Você tem um Flush Draw + duas pontas (Combo Draw). Esse tipo de bordo molhado conecta muito com o range do Big Blind. Apostar alto cria fold equity, constrói o pote caso você acerte, e protege sua equidade monstro.' }
    ],
    explanation: 'Bordos dinâmicos e conectados exigem tamanhos de aposta maiores (66%+) para cobrar de draws inferiores do oponente e punir mãos médias, além de alavancar a grande equidade do seu próprio draw.'
  },
  {
    id: 3,
    heroHand: ['2♥', '2♦'],
    board: ['A♣', 'K♦', 'Q♠'],
    context: 'Você deu raise do UTG, o Big Blind pagou. O Flop vem cheio de cartas altas (Broadway). Você tem apenas o par mais baixo.',
    options: [
      { text: 'Não Cbetar (Mesa / Check)', correct: true, feedback: 'Excelente escolha! Esse bordo (A-K-Q) conecta terrivelmente bem com as mãos que o oponente defende no Big Blind (pares médios, broadways, etc.), e sua mão tem pouquíssimo valor de melhora. Dar check é o mais seguro para controlar o pote.' },
      { text: 'Cbet Pequena (Aposta de 25% a 33% do Pote)', correct: false },
      { text: 'Cbet Grande (Aposta de 66% a 75% do Pote)', correct: false }
    ],
    explanation: 'Quando o bordo favorece muito o range de call do oponente ou quando você não tem vantagem de equidade e quer apenas dar check-fold/check-call de forma barata, dar Check (Mesa) é o melhor caminho.'
  },
  {
    id: 4,
    heroHand: ['K♥', 'Q♥'],
    board: ['J♣', '5♦', '2♠'],
    context: 'Você deu raise do MP (Posição Média), o Big Blind pagou. Você errou o Flop, mas tem duas cartas maiores que o bordo (Overcards).',
    options: [
      { text: 'Não Cbetar (Mesa / Check)', correct: false },
      { text: 'Cbet Pequena (Aposta de 25% a 33% do Pote)', correct: true, feedback: 'Correto! O bordo J-5-2 é seco e desconectado. Embora você tenha errado, você mantém a vantagem de cartas altas e pode fazer o oponente foldar mãos fracas com uma aposta barata (cbet pequena de blefe).' },
      { text: 'Cbet Grande (Aposta de 66% a 75% do Pote)', correct: false }
    ],
    explanation: 'Mão ideal para uma cbet de 1/3 do pote. Como o bordo é seco, o oponente vai desistir de muitas cartas sem valor, e caso ele pague, você ainda tem outs com suas overcards (K e Q).'
  },
  {
    id: 5,
    heroHand: ['A♣', 'Q♣'],
    board: ['T♦', '9♦', '8♠'],
    context: 'Você deu raise do Cutoff pré-flop, o Big Blind pagou. O Flop é altamente conectado e perigoso.',
    options: [
      { text: 'Não Cbetar (Mesa / Check)', correct: true, feedback: 'Excelente! Bordo super conectado (T-9-8 com flush draw de ouros). O range do Big Blind acertou em cheio essa mesa (duas pontas, trincas, dois pares). Dar check com AQ protege seu range e evita ser pago ou tomar check-raise.' },
      { text: 'Cbet Pequena (Aposta de 25% a 33% do Pote)', correct: false },
      { text: 'Cbet Grande (Aposta de 66% a 75% do Pote)', correct: false }
    ],
    explanation: 'Bordos com sequências completas ou altamente conectadas no range do BB devem ser jogados com extrema cautela pelo agressor pré-flop, gerando alta frequência de checks.'
  }
];

function getRandomCBETScenario() {
  const index = Math.floor(Math.random() * CBET_SCENARIOS.length);
  return CBET_SCENARIOS[index];
}

// Exportar funções caso seja usado um sistema de módulos, ou deixá-las no escopo global para compatibilidade direta no navegador
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SUITS,
    RANKS,
    SCENARIO_TABLE,
    Card,
    getShuffledDeck,
    generateScenario,
    generateRandomScenario,
    generateEVScenario,
    generateTextureScenario,
    getRandomCBETScenario,
    CBET_SCENARIOS
  };
}
