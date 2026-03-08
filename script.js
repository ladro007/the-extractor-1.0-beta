document.addEventListener('DOMContentLoaded', () => {
    // --- STATE ---
    let classi = JSON.parse(localStorage.getItem('interrogazioni_classi_v2')) || {};
    let activeClassId = null;
    let currentEditId = null;

    // --- DOM Elements ---
    const classSelect = document.getElementById('class-select');
    const btnNewClass = document.getElementById('btn-new-class');
    const btnEditClass = document.getElementById('btn-edit-class');
    const btnDeleteClass = document.getElementById('btn-delete-class');
    const classInfo = document.getElementById('class-info');
    const classCountStr = document.getElementById('class-count');
    const sectionExtraction = document.getElementById('section-extraction');

    const modalOverlay = document.getElementById('class-modal');
    const modalTitle = document.getElementById('modal-title');
    const classForm = document.getElementById('class-form');
    const modalClassName = document.getElementById('modal-class-name');
    const modalClassStudents = document.getElementById('modal-class-students');
    const modalCancel = document.getElementById('modal-cancel');
    const modalCloseIcon = document.getElementById('modal-close-icon');

    const daysForm = document.getElementById('days-form');
    const numGiorniInput = document.getElementById('num-giorni');
    
    const distributionForm = document.getElementById('distribution-form');
    const daysConfigContainer = document.getElementById('days-config-container');
    const remainingCountSpan = document.getElementById('remaining-count');
    const remainingBadge = document.getElementById('remaining-badge');
    const distributionError = document.getElementById('distribution-error');

    const resultsContainer = document.getElementById('results-container');
    const daysWrapper = document.getElementById('days-wrapper');
    const resultClassName = document.getElementById('result-class-name');
    const resetBtn = document.getElementById('reset-btn');

    // --- SETUP CLASSES ---
    function saveClasses() {
        localStorage.setItem('interrogazioni_classi_v2', JSON.stringify(classi));
        renderClassSelect();
    }

    function renderClassSelect() {
        const oldValue = classSelect.value;
        classSelect.innerHTML = '<option value="">-- Seleziona o crea una classe --</option>';
        for (const [id, c] of Object.entries(classi)) {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = c.name;
            classSelect.appendChild(opt);
        }
        if (classi[oldValue]) {
            classSelect.value = oldValue;
        } else {
            classSelect.value = '';
            handleClassChange();
        }
    }

    renderClassSelect();

    // --- EVENT LISTENERS ---
    classSelect.addEventListener('change', handleClassChange);

    function handleClassChange() {
        activeClassId = classSelect.value;
        if (activeClassId && classi[activeClassId]) {
            const c = classi[activeClassId];
            classInfo.classList.remove('hidden');
            classCountStr.textContent = c.students.length;
            
            btnEditClass.classList.remove('disabled');
            btnEditClass.removeAttribute('disabled');
            btnDeleteClass.classList.remove('disabled');
            btnDeleteClass.removeAttribute('disabled');
            
            sectionExtraction.classList.remove('disabled-card');
            
            daysForm.reset();
            distributionForm.classList.add('hidden');
            resultsContainer.classList.add('hidden');
        } else {
            classInfo.classList.add('hidden');
            btnEditClass.classList.add('disabled');
            btnEditClass.setAttribute('disabled', 'true');
            btnDeleteClass.classList.add('disabled');
            btnDeleteClass.setAttribute('disabled', 'true');
            sectionExtraction.classList.add('disabled-card');
            distributionForm.classList.add('hidden');
        }
    }

    function openModal() {
        // Rimuove 'hidden' (che imposta display:none)
        modalOverlay.classList.remove('hidden');
        // Un piccolo delay per far scattare la transition CSS su opacity/transform
        setTimeout(() => {
            modalOverlay.style.opacity = '1';
        }, 10);
    }

    function closeModal() {
        modalOverlay.classList.add('hidden');
    }

    btnNewClass.addEventListener('click', () => {
        currentEditId = null;
        modalTitle.textContent = 'Nuova Classe';
        modalClassName.value = '';
        modalClassStudents.value = '';
        openModal();
    });

    btnEditClass.addEventListener('click', () => {
        if (!activeClassId) return;
        currentEditId = activeClassId;
        const c = classi[activeClassId];
        modalTitle.textContent = 'Modifica Classe';
        modalClassName.value = c.name;
        modalClassStudents.value = c.students.join('\n');
        openModal();
    });

    btnDeleteClass.addEventListener('click', () => {
        if (!activeClassId) return;
        if (confirm(`Sei sicuro di voler eliminare la classe ${classi[activeClassId].name}?`)) {
            delete classi[activeClassId];
            saveClasses();
            handleClassChange();
        }
    });

    modalCancel.addEventListener('click', closeModal);
    modalCloseIcon.addEventListener('click', closeModal);

    classForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = modalClassName.value.trim();
        const rawStudents = modalClassStudents.value.split('\n');
        const students = rawStudents.map(s => s.trim()).filter(s => s.length > 0);

        if (!name || students.length === 0) {
            alert("Inserisci un nome per la classe e almeno un alunno.");
            return;
        }

        const id = currentEditId || 'cls_' + Date.now();
        classi[id] = { name, students };
        
        saveClasses();
        classSelect.value = id;
        handleClassChange();
        
        closeModal();
    });

    // --- EXTRACTION LOGIC ---
    daysForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const numGiorni = parseInt(numGiorniInput.value);
        if (numGiorni < 1) return;

        const maxStudents = classi[activeClassId].students.length;
        
        daysConfigContainer.innerHTML = '';
        
        // Auto distribute as suggestion
        let baseCount = Math.floor(maxStudents / numGiorni);
        let remainder = maxStudents % numGiorni;

        for (let i = 1; i <= numGiorni; i++) {
            const val = baseCount + (i <= remainder ? 1 : 0);

            const card = document.createElement('div');
            card.className = 'day-box';
            card.innerHTML = `
                <label>Giorno ${i}</label>
                <input type="number" class="day-quota" min="0" data-day="${i}" value="${val}" required>
            `;
            daysConfigContainer.appendChild(card);
        }

        distributionForm.classList.remove('hidden');
        updateRemainingCount();

        const quotaInputs = document.querySelectorAll('.day-quota');
        quotaInputs.forEach(input => {
            input.addEventListener('input', updateRemainingCount);
        });
        
        // Scroll slightly
        distributionForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    function updateRemainingCount() {
        if (!activeClassId) return;
        const maxStudents = classi[activeClassId].students.length;
        const quotaInputs = document.querySelectorAll('.day-quota');
        let totalAllocated = 0;
        
        quotaInputs.forEach(input => {
            totalAllocated += parseInt(input.value || 0);
        });

        const remaining = maxStudents - totalAllocated;
        const span = document.getElementById('remaining-count-p');
        
        if (remaining === 0) {
            span.innerHTML = `<i class="ph-fill ph-check-circle" style="color:var(--success)"></i><strong style="color:var(--success)">Perfetto! Tutti allocati.</strong>`;
            remainingBadge.style.borderColor = 'var(--success)';
            distributionError.innerHTML = '';
        } else if (remaining < 0) {
            span.innerHTML = `<i class="ph-fill ph-warning-circle" style="color:var(--danger)"></i><strong style="color:var(--danger)">Troppi! Hai superato di ${Math.abs(remaining)}</strong>`;
            remainingBadge.style.borderColor = 'var(--danger)';
            distributionError.innerHTML = '<i class="ph ph-warning"></i> Il numero totale eccede gli alunni della classe.';
        } else {
            span.innerHTML = `Da allocare: <strong>${remaining}</strong> su ${maxStudents}`;
            remainingBadge.style.borderColor = 'var(--border-light)';
            distributionError.innerHTML = '';
        }
    }

    distributionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const quotaInputs = document.querySelectorAll('.day-quota');
        const daysQuotas = [];
        let totalAllocated = 0;
        
        quotaInputs.forEach(input => {
            const v = parseInt(input.value || 0);
            daysQuotas.push(v);
            totalAllocated += v;
        });

        const maxStudents = classi[activeClassId].students.length;
        
        if (totalAllocated > maxStudents) {
            distributionError.innerHTML = '<i class="ph ph-warning"></i> Impossibile estrarre: hai assegnato più alunni di quanti ne esistano!';
            return;
        } else if (totalAllocated === 0) {
            distributionError.innerHTML = '<i class="ph ph-warning"></i> Assegna almeno un alunno.';
            return;
        }

        eseguiEstrazione(daysQuotas, classi[activeClassId]);
    });

    resetBtn.addEventListener('click', () => {
        resultsContainer.classList.remove('visible');
        setTimeout(() => {
            resultsContainer.classList.add('hidden');
            daysWrapper.innerHTML = '';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 500);
    });

    function eseguiEstrazione(daysQuotas, classeData) {
        if (resultsContainer.classList.contains('hidden')) {
            resultsContainer.classList.remove('hidden');
            // Timeout to allow display:block to apply before animating opacity
            setTimeout(() => {
                resultsContainer.classList.add('visible');
                resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 50);
        }
        
        daysWrapper.innerHTML = '';
        resultClassName.textContent = `Classe: ${classeData.name}`;

        let alunniToShuffle = classeData.students.map((nome, index) => ({
            num: index + 1,
            nome: nome
        }));
        
        // Fisher-Yates shuffle
        for (let i = alunniToShuffle.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [alunniToShuffle[i], alunniToShuffle[j]] = [alunniToShuffle[j], alunniToShuffle[i]];
        }

        let studenteIndex = 0;
        let delayCard = 0;

        for (let giornoIndice = 0; giornoIndice < daysQuotas.length; giornoIndice++) {
            const quantita = daysQuotas[giornoIndice];
            if (quantita <= 0) continue;

            const card = document.createElement('div');
            card.className = 'day-result-card';
            card.style.animationDelay = `${delayCard}s`;
            
            const header = document.createElement('div');
            header.className = 'day-result-header';
            header.innerHTML = `
                <h4><i class="ph ph-calendar-check"></i> Giorno ${giornoIndice + 1}</h4>
                <span>${quantita} alunni</span>
            `;
            
            const list = document.createElement('div');
            list.className = 'student-items';

            let interrogatiOggi = 0;
            let delayBadge = delayCard + 0.3;

            while (interrogatiOggi < quantita && studenteIndex < alunniToShuffle.length) {
                const studente = alunniToShuffle[studenteIndex];

                const row = document.createElement('div');
                row.className = 'student-row';
                row.style.animationDelay = `${delayBadge}s`;
                
                row.innerHTML = `
                    <div class="student-num">${studente.num}</div>
                    <div class="student-name">${studente.nome}</div>
                `;
                
                list.appendChild(row);
                
                studenteIndex++;
                interrogatiOggi++;
                delayBadge += 0.08; 
            }

            card.appendChild(header);
            card.appendChild(list);
            daysWrapper.appendChild(card);

            delayCard += 0.15; 
        }
    }
});
