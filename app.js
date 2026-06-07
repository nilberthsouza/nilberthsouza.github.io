/**
 * app.js
 * Controlador da Interface do Usuário (UI) e fluxo dos treinamentos.
 */

document.addEventListener('DOMContentLoaded', () => {
  // === ESTADO GLOBAL ===
  const state = {
    currentSection: 'dashboard',
    theme: 'dark',
    stats: {
      totalPlayed: 0,
      correctPlayed: 0,
      currentStreak: 0,
      bestStreak: 0
    },
    // Estados específicos de treino
    t1: {
      currentScenario: null
    },
    t2: {
      currentScenario: null,
      mode: 'standard', // 'standard' | 'inverse'
      selectedProb: null,
      inverseTarget: null // { probability: 16, correctAnswers: [...] }
    },
    t3: {
      currentScenario: null,
      mode: 'easy' // 'easy' | 'hard'
    },
    t4: {
      currentScenario: null
    },
    t5: {
      currentScenario: null,
      selectedOptionIndex: null
    }
  };

  // === ELEMENTOS DOM ===
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const themeText = document.getElementById('theme-text');
  const sidebar = document.getElementById('sidebar');
  const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
  const pageTitle = document.getElementById('page-title');

  // Mini Stats Topo
  const statsAccuracyTop = document.getElementById('stats-accuracy-top');
  const statsStreakTop = document.getElementById('stats-streak-top');

  // Stats Dashboard
  const statsTotalPlayed = document.getElementById('stats-total-played');
  const statsCorrectPlayed = document.getElementById('stats-correct-played');
  const statsAccuracy = document.getElementById('stats-accuracy');
  const statsBestStreak = document.getElementById('stats-best-streak');

  // SPA Sections
  const navItems = document.querySelectorAll('.nav-item');
  const spaSections = document.querySelectorAll('.spa-section');
  const trainingCards = document.querySelectorAll('.training-card');

  // === SISTEMA DE TEMAS (LIGHT / DARK) ===
  function setTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    state.theme = themeName;
    localStorage.setItem('poker_theme', themeName);
    
    if (themeName === 'light') {
      themeText.textContent = 'Tema Escuro';
    } else {
      themeText.textContent = 'Tema Claro';
    }
  }

  // Inicializar Tema
  const savedTheme = localStorage.getItem('poker_theme') || 'dark';
  setTheme(savedTheme);

  themeToggleBtn.addEventListener('click', () => {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  });

  // Menu Mobile Toggle
  mobileMenuToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    sidebar.classList.toggle('open');
    if (sidebar.classList.contains('open')) {
      // Criar overlay
      const overlay = document.createElement('div');
      overlay.className = 'sidebar-overlay';
      overlay.id = 'sidebar-overlay';
      document.body.appendChild(overlay);
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.remove();
      });
    } else {
      document.getElementById('sidebar-overlay')?.remove();
    }
  });

  // === NAVEGAÇÃO SPA ===
  function navigateTo(targetId) {
    // Esconder menu lateral no mobile
    sidebar.classList.remove('open');
    document.getElementById('sidebar-overlay')?.remove();

    // Atualizar classe ativa na navegação
    navItems.forEach(item => {
      if (item.getAttribute('data-target') === targetId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Mostrar seção correspondente
    spaSections.forEach(section => {
      if (section.id === `sec-${targetId}`) {
        section.classList.add('active');
      } else {
        section.classList.remove('active');
      }
    });

    state.currentSection = targetId;
    
    // Atualizar Título do Topo
    const targetNavItem = document.querySelector(`.nav-item[data-target="${targetId}"]`);
    if (targetNavItem) {
      pageTitle.textContent = targetNavItem.innerText.replace(/^\d\s+/, '').replace(/^\d/, '').trim();
    } else {
      pageTitle.textContent = 'Dashboard';
    }

    // Inicializar o treino específico se for selecionado
    if (targetId === 'training-1') initT1();
    if (targetId === 'training-2') initT2();
    if (targetId === 'training-3') initT3();
    if (targetId === 'training-4') initT4();
    if (targetId === 'training-5') initT5();
  }

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const target = item.getAttribute('data-target');
      navigateTo(target);
    });
  });

  // Cliques nos cards do Dashboard
  trainingCards.forEach(card => {
    card.addEventListener('click', () => {
      const target = card.getAttribute('data-target');
      navigateTo(target);
    });
  });

  // === SISTEMA DE ESTATÍSTICAS (LOCALSTORAGE) ===
  function loadStats() {
    const savedStats = localStorage.getItem('poker_stats');
    if (savedStats) {
      state.stats = JSON.parse(savedStats);
    }
    updateStatsUI();
  }

  function saveStats() {
    localStorage.setItem('poker_stats', JSON.stringify(state.stats));
  }

  function updateStatsUI() {
    const total = state.stats.totalPlayed;
    const correct = state.stats.correctPlayed;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const streak = state.stats.currentStreak;
    const best = state.stats.bestStreak;

    // Atualizar UI
    statsAccuracyTop.textContent = `${accuracy}%`;
    statsStreakTop.textContent = `🔥 ${streak}`;

    if (statsTotalPlayed) statsTotalPlayed.textContent = total;
    if (statsCorrectPlayed) statsCorrectPlayed.textContent = correct;
    if (statsAccuracy) statsAccuracy.textContent = `${accuracy}%`;
    if (statsBestStreak) statsBestStreak.textContent = best;
  }

  function incrementScore(isCorrect) {
    state.stats.totalPlayed += 1;
    if (isCorrect) {
      state.stats.correctPlayed += 1;
      state.stats.currentStreak += 1;
      if (state.stats.currentStreak > state.stats.bestStreak) {
        state.stats.bestStreak = state.stats.currentStreak;
      }
    } else {
      state.stats.currentStreak = 0;
    }
    saveStats();
    updateStatsUI();
  }

  loadStats();

  // === RENDERIZADORES DE CARTAS ===
  function renderCards(containerElement, cardsArray) {
    containerElement.innerHTML = '';
    cardsArray.forEach(card => {
      containerElement.innerHTML += card.html;
    });
  }

  // === TREINAMENTO 1: POKER OUTS TRAINER ===
  const t1BoardCards = document.getElementById('t1-board-cards');
  const t1HeroCards = document.getElementById('t1-hero-cards');
  const t1OutsInput = document.getElementById('t1-outs-input');
  const t1CheckBtn = document.getElementById('t1-check-btn');
  const t1Feedback = document.getElementById('t1-feedback');
  const t1NextBtn = document.getElementById('t1-next-btn');
  const t1StageBadge = document.getElementById('t1-stage-badge');

  function initT1() {
    state.t1.currentScenario = generateRandomScenario();
    const sc = state.t1.currentScenario;

    renderCards(t1BoardCards, sc.board);
    renderCards(t1HeroCards, sc.hand);

    t1StageBadge.textContent = sc.stage.toUpperCase();
    t1OutsInput.value = '';
    t1OutsInput.disabled = false;
    t1CheckBtn.classList.remove('hidden');
    t1Feedback.classList.add('hidden');
  }

  t1CheckBtn.addEventListener('click', () => {
    const userVal = parseInt(t1OutsInput.value.trim(), 10);
    if (isNaN(userVal)) {
      alert('Por favor, insira um número válido de outs.');
      return;
    }

    const correctOuts = state.t1.currentScenario.outs;
    const isCorrect = userVal === correctOuts;

    t1OutsInput.disabled = true;
    t1CheckBtn.classList.add('hidden');

    t1Feedback.className = `feedback-card ${isCorrect ? 'correct' : 'incorrect'}`;
    const statusTitle = t1Feedback.querySelector('.title');
    const statusIcon = t1Feedback.querySelector('.icon');
    const explanationDiv = t1Feedback.querySelector('.feedback-explanation');

    if (isCorrect) {
      statusTitle.textContent = 'Resposta Correta!';
      statusIcon.innerHTML = '✅';
    } else {
      statusTitle.textContent = `Resposta Incorreta (O correto é ${correctOuts})`;
      statusIcon.innerHTML = '❌';
    }

    explanationDiv.innerHTML = `
      <p>Você respondeu <strong>${userVal}</strong> outs.</p>
      <p class="mt-2"><strong>Análise:</strong> ${state.t1.currentScenario.explanation}</p>
    `;

    t1Feedback.classList.remove('hidden');
    incrementScore(isCorrect);
  });

  t1NextBtn.addEventListener('click', initT1);


  // === TREINAMENTO 2: CENÁRIOS E PROBABILIDADES ===
  const t2ModeStandard = document.getElementById('t2-mode-standard');
  const t2ModeInverse = document.getElementById('t2-mode-inverse');
  const t2StandardView = document.getElementById('t2-standard-view');
  const t2InverseView = document.getElementById('t2-inverse-view');
  const t2Feedback = document.getElementById('t2-feedback');
  const t2NextBtnT2 = document.getElementById('t2-next-btn');

  // Elementos do modo Padrão
  const t2BoardCards = document.getElementById('t2-board-cards');
  const t2HeroCards = document.getElementById('t2-hero-cards');
  const t2StageText = document.getElementById('t2-stage-text');
  const t2ScenarioSelect = document.getElementById('t2-scenario-select');
  const t2ProbsContainer = document.getElementById('t2-probs-container');

  // Elementos do modo Reverso
  const t2InvProbDisplay = document.getElementById('t2-inv-prob-display');
  const t2InvStageDisplay = document.getElementById('t2-inv-stage-display');
  const t2InvSubmitBtn = document.getElementById('t2-inv-submit-btn');

  function initT2() {
    t2Feedback.classList.add('hidden');
    state.t2.selectedProb = null;

    if (state.t2.mode === 'standard') {
      t2StandardView.classList.remove('hidden');
      t2InverseView.classList.add('hidden');

      state.t2.currentScenario = generateRandomScenario();
      const sc = state.t2.currentScenario;

      renderCards(t2BoardCards, sc.board);
      renderCards(t2HeroCards, sc.hand);
      t2StageText.textContent = sc.stage.toUpperCase();
      t2ScenarioSelect.value = '';
      t2ScenarioSelect.disabled = false;

      // Renderizar 5 botões de probabilidade para a street atual
      // Se flop: 16%, 24%, 32%, 36%, 60%
      // Se turn: 8%, 12%, 16%, 18%, 30%
      const probs = sc.stage === 'flop' ? [16, 24, 32, 36, 60] : [8, 12, 16, 18, 30];
      // Misturar para não estar necessariamente ordenado
      probs.sort(() => Math.random() - 0.5);

      t2ProbsContainer.innerHTML = '';
      probs.forEach(p => {
        const btn = document.createElement('button');
        btn.className = 'prob-box';
        btn.textContent = `${p}%`;
        btn.addEventListener('click', () => {
          // Se já respondeu, ignorar cliques
          if (t2ScenarioSelect.disabled) return;

          // Verificar se selecionou o dropdown primeiro
          const selectedScenario = t2ScenarioSelect.value;
          if (!selectedScenario) {
            alert('Por favor, primeiro selecione a melhor mão/cenário de draw no menu suspenso acima!');
            return;
          }

          // Selecionar visualmente
          document.querySelectorAll('.prob-box').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          state.t2.selectedProb = p;

          // Verificar Resposta Imediatamente
          checkStandardT2(selectedScenario, p);
        });
        t2ProbsContainer.appendChild(btn);
      });

    } else {
      // Modo Reverso (Escolher cenários baseado na probabilidade)
      t2StandardView.classList.add('hidden');
      t2InverseView.classList.remove('hidden');

      // Limpar Checkboxes
      const checkboxes = document.querySelectorAll('input[name="t2-inv-scenario"]');
      checkboxes.forEach(cb => {
        cb.checked = false;
        cb.disabled = false;
      });
      t2InvSubmitBtn.classList.remove('hidden');

      // Selecionar uma probabilidade da tabela geral
      // Para criar mais de uma possibilidade quando houver, 16% é ideal (Gutter no Flop e OESD no Turn)
      const options = [
        { prob: 16, stage: 'Flop & Turn', desc: '16%', matches: [
          { type: 'gutter', stage: 'flop' },
          { type: 'oesd', stage: 'turn' }
        ]},
        { prob: 8, stage: 'Turn', desc: '8%', matches: [{ type: 'gutter', stage: 'turn' }]},
        { prob: 12, stage: 'Turn', desc: '12%', matches: [{ type: 'overcards', stage: 'turn' }]},
        { prob: 24, stage: 'Flop', desc: '24%', matches: [{ type: 'overcards', stage: 'flop' }]},
        { prob: 32, stage: 'Flop', desc: '32%', matches: [{ type: 'oesd', stage: 'flop' }]},
        { prob: 36, stage: 'Flop', desc: '36%', matches: [{ type: 'flush_draw', stage: 'flop' }]},
        { prob: 18, stage: 'Turn', desc: '18%', matches: [{ type: 'flush_draw', stage: 'turn' }]},
        { prob: 30, stage: 'Turn', desc: '30%', matches: [{ type: 'combo_draw', stage: 'turn' }]},
        { prob: 60, stage: 'Flop', desc: '60%', matches: [{ type: 'combo_draw', stage: 'flop' }]}
      ];

      // Escolher uma de forma aleatória
      const chosen = options[Math.floor(Math.random() * options.length)];
      state.t2.inverseTarget = chosen;

      t2InvProbDisplay.textContent = chosen.desc;
      t2InvStageDisplay.textContent = chosen.stage;

      // Desenhar a lista de checkboxes dinâmica com base nas chaves do SCENARIO_TABLE
      // Para este exercício, mostramos os cenários gerais da tabela
      const container = document.getElementById('t2-inv-scenarios-container');
      container.innerHTML = `
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="gutter_flop">
          <span>Gutter (Broca) no Flop (~16% / 4 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="gutter_turn">
          <span>Gutter (Broca) no Turn (~8% / 4 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="overcards_flop">
          <span>Overcards (Duas cartas maiores) no Flop (~24% / 6 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="overcards_turn">
          <span>Overcards (Duas cartas maiores) no Turn (~12% / 6 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="oesd_flop">
          <span>OESD (Sequência aberta) no Flop (~32% / 8 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="oesd_turn">
          <span>OESD (Sequência aberta) no Turn (~16% / 8 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="flush_draw_flop">
          <span>Flush Draw no Flop (~36% / 9 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="flush_draw_turn">
          <span>Flush Draw no Turn (~18% / 9 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="combo_draw_flop">
          <span>Combo Draw no Flop (~60% / 15 Outs)</span>
        </label>
        <label class="checkbox-item">
          <input type="checkbox" name="t2-inv-scenario" value="combo_draw_turn">
          <span>Combo Draw no Turn (~30% / 15 Outs)</span>
        </label>
      `;
    }
  }

  // Alternadores de Modo no Treino 2
  t2ModeStandard.addEventListener('click', () => {
    t2ModeStandard.classList.add('active');
    t2ModeInverse.classList.remove('active');
    state.t2.mode = 'standard';
    initT2();
  });

  t2ModeInverse.addEventListener('click', () => {
    t2ModeInverse.classList.add('active');
    t2ModeStandard.classList.remove('active');
    state.t2.mode = 'inverse';
    initT2();
  });

  // Validador Modo Padrão
  function checkStandardT2(selectedScenario, selectedProb) {
    const sc = state.t2.currentScenario;
    const correctScenario = sc.type;
    const correctProb = sc.probability;

    const isScenarioCorrect = selectedScenario === correctScenario;
    const isProbCorrect = selectedProb === correctProb;
    const isAllCorrect = isScenarioCorrect && isProbCorrect;

    // Desabilitar UI
    t2ScenarioSelect.disabled = true;

    t2Feedback.className = `feedback-card ${isAllCorrect ? 'correct' : 'incorrect'}`;
    const statusTitle = t2Feedback.querySelector('.title');
    const statusIcon = t2Feedback.querySelector('.icon');
    const explanationDiv = t2Feedback.querySelector('.feedback-explanation');

    if (isAllCorrect) {
      statusTitle.textContent = 'Tudo Correto!';
      statusIcon.innerHTML = '✅';
    } else {
      statusTitle.textContent = 'Combinação Incorreta!';
      statusIcon.innerHTML = '❌';
    }

    explanationDiv.innerHTML = `
      <p>Você selecionou: <strong>Cenário:</strong> ${SCENARIO_TABLE[selectedScenario]?.name || selectedScenario} | <strong>Probabilidade:</strong> ${selectedProb}%.</p>
      <p class="mt-2"><strong>Gabarito da Mesa:</strong></p>
      <ul>
        <li>Cenário Correto: <strong>${sc.typeName}</strong> (Sua resposta: ${isScenarioCorrect ? '✅' : '❌'})</li>
        <li>Probabilidade Correta no ${sc.stage === 'flop' ? 'Flop' : 'Turn'}: <strong>${correctProb}%</strong> (Sua resposta: ${isProbCorrect ? '✅' : '❌'})</li>
      </ul>
      <p class="mt-2"><strong>Explicação:</strong> ${sc.explanation}</p>
    `;

    t2Feedback.classList.remove('hidden');
    incrementScore(isAllCorrect);
  }

  // Validador Modo Reverso (Inverse Submit)
  t2InvSubmitBtn.addEventListener('click', () => {
    const chosenValues = [];
    const checkboxes = document.querySelectorAll('input[name="t2-inv-scenario"]:checked');
    checkboxes.forEach(cb => chosenValues.push(cb.value));

    const target = state.t2.inverseTarget;
    // As respostas corretas mapeadas no target são no formato 'tipo_street'
    const correctKeys = target.matches.map(m => `${m.type}_${m.stage}`);

    // Verificar se conjuntos batem perfeitamente
    const isCorrect = correctKeys.length === chosenValues.length &&
                      correctKeys.every(k => chosenValues.includes(k));

    // Desabilitar checkboxes
    document.querySelectorAll('input[name="t2-inv-scenario"]').forEach(cb => cb.disabled = true);
    t2InvSubmitBtn.classList.add('hidden');

    t2Feedback.className = `feedback-card ${isCorrect ? 'correct' : 'incorrect'}`;
    const statusTitle = t2Feedback.querySelector('.title');
    const statusIcon = t2Feedback.querySelector('.icon');
    const explanationDiv = t2Feedback.querySelector('.feedback-explanation');

    if (isCorrect) {
      statusTitle.textContent = 'Excelente! Você acertou!';
      statusIcon.innerHTML = '✅';
    } else {
      statusTitle.textContent = 'Erro na seleção!';
      statusIcon.innerHTML = '❌';
    }

    // Gerar lista legível de acertos
    const readableCorrect = target.matches.map(m => {
      const stageName = m.stage === 'flop' ? 'Flop' : 'Turn';
      return `${SCENARIO_TABLE[m.type].name} no ${stageName}`;
    }).join(' e ');

    explanationDiv.innerHTML = `
      <p>A probabilidade de <strong>${target.desc}</strong> corresponde a: <strong>${readableCorrect}</strong>.</p>
      <p class="mt-2">Você selecionou: <em>${chosenValues.map(v => v.replace('_', ' no ')).join(', ') || 'Nenhuma opção'}</em>.</p>
    `;

    t2Feedback.classList.remove('hidden');
    incrementScore(isCorrect);
  });

  t2NextBtnT2.addEventListener('click', initT2);


  // === TREINAMENTO 3: POT ODDS & EV ===
  const t3ModeEasy = document.getElementById('t3-mode-easy');
  const t3ModeHard = document.getElementById('t3-mode-hard');
  const t3PotSize = document.getElementById('t3-pot-size');
  const t3CallSize = document.getElementById('t3-call-size');
  const t3EasyInfoBox = document.getElementById('t3-easy-info-box');
  const t3EasyEquity = document.getElementById('t3-easy-equity');
  const t3HardCardsBox = document.getElementById('t3-hard-cards-box');
  const t3BoardCards = document.querySelector('#t3-hard-cards-box #t3-board-cards');
  const t3HeroCards = document.querySelector('#t3-hard-cards-box #t3-hero-cards');
  const t3StageBadge = document.querySelector('#t3-hard-cards-box #t3-stage-badge');

  const t3BtnPlus = document.getElementById('t3-btn-plus');
  const t3BtnMinus = document.getElementById('t3-btn-minus');
  const t3Feedback = document.getElementById('t3-feedback');
  const t3NextBtnT3 = document.getElementById('t3-next-btn');

  function initT3() {
    t3Feedback.classList.add('hidden');
    t3BtnPlus.disabled = false;
    t3BtnMinus.disabled = false;

    state.t3.currentScenario = generateEVScenario(state.t3.mode);
    const sc = state.t3.currentScenario;

    t3PotSize.textContent = `$${sc.pot}`;
    t3CallSize.textContent = `$${sc.call}`;

    if (state.t3.mode === 'easy') {
      t3EasyInfoBox.classList.remove('hidden');
      t3HardCardsBox.classList.add('hidden');
      t3EasyEquity.textContent = `${sc.equity}%`;
    } else {
      t3EasyInfoBox.classList.add('hidden');
      t3HardCardsBox.classList.remove('hidden');

      renderCards(t3BoardCards, sc.baseScenario.board);
      renderCards(t3HeroCards, sc.baseScenario.hand);
      t3StageBadge.textContent = sc.baseScenario.stage.toUpperCase();
    }
  }

  t3ModeEasy.addEventListener('click', () => {
    t3ModeEasy.classList.add('active');
    t3ModeHard.classList.remove('active');
    state.t3.mode = 'easy';
    initT3();
  });

  t3ModeHard.addEventListener('click', () => {
    t3ModeHard.classList.add('active');
    t3ModeEasy.classList.remove('active');
    state.t3.mode = 'hard';
    initT3();
  });

  function checkT3Answer(userDecisionPlus) {
    const sc = state.t3.currentScenario;
    const isCorrect = userDecisionPlus === sc.isEVPositive;

    t3BtnPlus.disabled = true;
    t3BtnMinus.disabled = true;

    t3Feedback.className = `feedback-card ${isCorrect ? 'correct' : 'incorrect'}`;
    const statusTitle = t3Feedback.querySelector('.title');
    const statusIcon = t3Feedback.querySelector('.icon');
    const explanationDiv = t3Feedback.querySelector('.feedback-explanation');

    if (isCorrect) {
      statusTitle.textContent = 'Decisão Correta!';
      statusIcon.innerHTML = '✅';
    } else {
      statusTitle.textContent = 'Decisão Incorreta!';
      statusIcon.innerHTML = '❌';
    }

    explanationDiv.innerHTML = `
      <p>Você escolheu: <strong>${userDecisionPlus ? '+EV (Pagar)' : '-EV (Desistir)'}</strong>.</p>
      <div class="mt-2" style="background: rgba(0,0,0,0.1); padding: 12px; border-radius: 8px;">
        ${sc.explanation.replace(/\n/g, '<br>')}
      </div>
    `;

    t3Feedback.classList.remove('hidden');
    incrementScore(isCorrect);
  }

  t3BtnPlus.addEventListener('click', () => checkT3Answer(true));
  t3BtnMinus.addEventListener('click', () => checkT3Answer(false));
  t3NextBtnT3.addEventListener('click', initT3);


  // === TREINAMENTO 4: TEXTURA DO BORDO ===
  const t4BoardCards = document.getElementById('t4-board-cards');
  const t4StageBadge = document.getElementById('t4-stage-badge');
  const t4CheckBtn = document.getElementById('t4-check-btn');
  const t4Feedback = document.getElementById('t4-feedback');
  const t4NextBtnT4 = document.getElementById('t4-next-btn');

  function initT4() {
    t4Feedback.classList.add('hidden');
    t4CheckBtn.classList.remove('hidden');

    // Resetar Radios para o padrão
    document.getElementById('t4-rad-dry').checked = true;
    document.getElementById('t4-rad-unpaired').checked = true;
    document.getElementById('t4-rad-rainbow').checked = true;

    // Habilitar Radios
    document.querySelectorAll('input[name="texture-connect"]').forEach(r => r.disabled = false);
    document.querySelectorAll('input[name="texture-pair"]').forEach(r => r.disabled = false);
    document.querySelectorAll('input[name="texture-suits"]').forEach(r => r.disabled = false);

    state.t4.currentScenario = generateTextureScenario();
    const sc = state.t4.currentScenario;

    renderCards(t4BoardCards, sc.board);
    t4StageBadge.textContent = sc.stage.toUpperCase();
  }

  t4CheckBtn.addEventListener('click', () => {
    const selectedConnect = document.querySelector('input[name="texture-connect"]:checked').value;
    const selectedPair = document.querySelector('input[name="texture-pair"]:checked').value;
    const selectedSuits = document.querySelector('input[name="texture-suits"]:checked').value;

    const sc = state.t4.currentScenario;

    const isConnectCorrect = selectedConnect === sc.texture;
    const isPairCorrect = (selectedPair === 'paired') === sc.isPaired;
    const isSuitsCorrect = selectedSuits === sc.suitType;

    const isAllCorrect = isConnectCorrect && isPairCorrect && isSuitsCorrect;

    // Desabilitar Inputs
    document.querySelectorAll('input[name="texture-connect"]').forEach(r => r.disabled = true);
    document.querySelectorAll('input[name="texture-pair"]').forEach(r => r.disabled = true);
    document.querySelectorAll('input[name="texture-suits"]').forEach(r => r.disabled = true);
    t4CheckBtn.classList.add('hidden');

    t4Feedback.className = `feedback-card ${isAllCorrect ? 'correct' : 'incorrect'}`;
    const statusTitle = t4Feedback.querySelector('.title');
    const statusIcon = t4Feedback.querySelector('.icon');
    const explanationDiv = t4Feedback.querySelector('.feedback-explanation');

    if (isAllCorrect) {
      statusTitle.textContent = 'Gabaritou a Textura!';
      statusIcon.innerHTML = '✅';
    } else {
      statusTitle.textContent = 'Uma ou mais classificações estão incorretas!';
      statusIcon.innerHTML = '❌';
    }

    explanationDiv.innerHTML = `
      <p><strong>Suas escolhas:</strong></p>
      <ul>
        <li>Conectividade: ${selectedConnect === 'wet' ? 'Molhado (Wet)' : 'Seco (Dry)'} (${isConnectCorrect ? '✅' : '❌'})</li>
        <li>Pares: ${selectedPair === 'paired' ? 'Pareado' : 'Não Pareado'} (${isPairCorrect ? '✅' : '❌'})</li>
        <li>Naipes: ${selectedSuits === 'rainbow' ? 'Arco-Íris' : selectedSuits === 'twotone' ? 'Bicolor' : 'Monocromático'} (${isSuitsCorrect ? '✅' : '❌'})</li>
      </ul>
      <p class="mt-2"><strong>Análise da Mesa:</strong></p>
      <div style="background: rgba(0,0,0,0.1); padding: 12px; border-radius: 8px;">
        ${sc.explanation}
      </div>
    `;

    t4Feedback.classList.remove('hidden');
    incrementScore(isAllCorrect);
  });

  t4NextBtnT4.addEventListener('click', initT4);


  // === TREINAMENTO 5: CBET ===
  const t5ContextText = document.getElementById('t5-context-text');
  const t5BoardCards = document.getElementById('t5-board-cards');
  const t5HeroCards = document.getElementById('t5-hero-cards');
  const t5OptionsContainer = document.getElementById('t5-options-container');
  const t5CheckBtn = document.getElementById('t5-check-btn');
  const t5Feedback = document.getElementById('t5-feedback');
  const t5NextBtnT5 = document.getElementById('t5-next-btn');

  function initT5() {
    t5Feedback.classList.add('hidden');
    t5CheckBtn.classList.remove('hidden');
    state.t5.selectedOptionIndex = null;

    state.t5.currentScenario = getRandomCBETScenario();
    const sc = state.t5.currentScenario;

    // Converter textos de cartas nos cenários para Cards do motor
    // Ex: "A♦" -> rank: "A", suit: "d"
    function parseScenarioCards(cardStrings) {
      return cardStrings.map(str => {
        const char = str[0];
        const suitChar = str[1];
        let symbol = 's';
        if (suitChar === '♥' || suitChar === 'h') symbol = 'h';
        else if (suitChar === '♦' || suitChar === 'd') symbol = 'd';
        else if (suitChar === '♣' || suitChar === 'c') symbol = 'c';
        
        const rankObj = RANKS.find(r => r.char === char);
        const suitObj = SUITS.find(s => s.symbol === symbol);
        return new Card(rankObj, suitObj);
      });
    }

    t5ContextText.textContent = sc.context;
    renderCards(t5BoardCards, parseScenarioCards(sc.board));
    renderCards(t5HeroCards, parseScenarioCards(sc.heroHand));

    // Renderizar Opções
    t5OptionsContainer.innerHTML = '';
    sc.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'cbet-option-btn';
      btn.textContent = opt.text;
      btn.addEventListener('click', () => {
        if (state.t5.selectedOptionIndex !== null) return; // Bloquear clique se já avaliado
        
        document.querySelectorAll('.cbet-option-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.t5.selectedOptionIndex = idx;
      });
      t5OptionsContainer.appendChild(btn);
    });
  }

  t5CheckBtn.addEventListener('click', () => {
    if (state.t5.selectedOptionIndex === null) {
      alert('Por favor, selecione uma das opções de aposta.');
      return;
    }

    const sc = state.t5.currentScenario;
    const selectedIdx = state.t5.selectedOptionIndex;
    const chosenOpt = sc.options[selectedIdx];
    const isCorrect = chosenOpt.correct;

    t5CheckBtn.classList.add('hidden');

    t5Feedback.className = `feedback-card ${isCorrect ? 'correct' : 'incorrect'}`;
    const statusTitle = t5Feedback.querySelector('.title');
    const statusIcon = t5Feedback.querySelector('.icon');
    const explanationDiv = t5Feedback.querySelector('.feedback-explanation');

    if (isCorrect) {
      statusTitle.textContent = 'Excelente! Ação correta!';
      statusIcon.innerHTML = '✅';
    } else {
      statusTitle.textContent = 'Ação Imprecisa!';
      statusIcon.innerHTML = '❌';
    }

    explanationDiv.innerHTML = `
      <p>Você escolheu: <strong>${chosenOpt.text}</strong>.</p>
      <p class="mt-2"><strong>Análise GTO / Prática:</strong> ${chosenOpt.feedback || 'Opção não recomendada.'}</p>
      <p class="mt-2"><strong>Justificativa Detalhada:</strong> ${sc.explanation}</p>
    `;

    t5Feedback.classList.remove('hidden');
    incrementScore(isCorrect);
  });

  t5NextBtnT5.addEventListener('click', initT5);

  // Inicializar na dashboard de boas-vindas
  navigateTo('dashboard');
});
