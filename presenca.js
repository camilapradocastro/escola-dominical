
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("formPresenca");
    const turma = document.getElementById("turma");
    const tipoCadastro = document.getElementById("tipoCadastro");
    const botaoConfirmar = document.getElementById("botaoConfirmar");
    const mensagem = document.getElementById("mensagemPresenca");

    // Área do aluno
    const areaAluno = document.getElementById("areaAluno");
    const nomeAluno = document.getElementById("nomeAluno");
    const sugestoesAlunos = document.getElementById("sugestoesAlunos");
    const alunoSelecionado = document.getElementById("alunoSelecionado");

    // Área do visitante
    const areaVisitante = document.getElementById("areaVisitante");
    const nomeVisitante = document.getElementById("nomeVisitante");
    const sugestoesVisitantes = document.getElementById("sugestoesVisitantes");
    const visitanteSelecionado = document.getElementById("visitanteSelecionado");
    const dadosNovoVisitante = document.getElementById("dadosNovoVisitante");
    const nascimentoVisitante = document.getElementById("nascimentoVisitante");
    const sexoVisitante = document.getElementById("sexoVisitante");

    let temporizadorAluno;
    let temporizadorVisitante;

    // Data máxima permitida: hoje
    nascimentoVisitante.max = new Date().toLocaleDateString("en-CA");

    function mostrarMensagem(texto, sucesso = false) {
        mensagem.textContent = texto;
        mensagem.style.color = sucesso ? "#34734A" : "#984D4D";
    }

    function limparMensagem() {
        mensagem.textContent = "";
    }

    function limparSugestoes(elemento) {
        elemento.innerHTML = "";
    }

    function criarSugestao(elemento, item, aoSelecionar) {
        const opcao = document.createElement("button");

        opcao.type = "button";
        opcao.className = "item-sugestao";
        opcao.textContent = item.nome;

        opcao.addEventListener("click", () => {
            aoSelecionar(item);
            limparSugestoes(elemento);
        });

        elemento.appendChild(opcao);
    }

    // Atualiza a disponibilidade do botão
    function atualizarBotao() {
        let valido = false;

        if (turma.value && tipoCadastro.value === "aluno") {
            valido = Boolean(alunoSelecionado.value);
        }

        if (turma.value && tipoCadastro.value === "visitante") {
            if (visitanteSelecionado.value) {
                valido = true;
            } else {
                valido =
                    nomeVisitante.value.trim().length >= 2 &&
                    nascimentoVisitante.value !== "" &&
                    sexoVisitante.value !== "";
            }
        }

        botaoConfirmar.disabled = !valido;
    }

    // Carrega as turmas
    async function carregarTurmas() {
        turma.innerHTML = '<option value="">Carregando turmas...</option>';

        const { data, error } = await supabaseClient.rpc(
            "listar_turmas_presenca"
        );

        if (error) {
            console.error("Erro ao carregar turmas:", error);
            turma.innerHTML = '<option value="">Erro ao carregar turmas</option>';
            mostrarMensagem("Não foi possível carregar as turmas.");
            return;
        }

        turma.innerHTML = '<option value="">Selecione sua turma</option>';

        data.forEach((item) => {
            const opcao = document.createElement("option");
            opcao.value = item.id;
            opcao.textContent = item.nome;
            turma.appendChild(opcao);
        });

        atualizarBotao();
    }

    // Limpa as seleções quando a turma muda
    turma.addEventListener("change", () => {
        alunoSelecionado.value = "";
        visitanteSelecionado.value = "";

        nomeAluno.value = "";
        nomeVisitante.value = "";

        limparSugestoes(sugestoesAlunos);
        limparSugestoes(sugestoesVisitantes);

        dadosNovoVisitante.hidden = true;

        limparMensagem();
        atualizarBotao();
    });

    // Alterna entre aluno e visitante
    tipoCadastro.addEventListener("change", () => {
        areaAluno.hidden = tipoCadastro.value !== "aluno";
        areaVisitante.hidden = tipoCadastro.value !== "visitante";

        alunoSelecionado.value = "";
        visitanteSelecionado.value = "";

        nomeAluno.value = "";
        nomeVisitante.value = "";

        nascimentoVisitante.value = "";
        sexoVisitante.value = "";

        dadosNovoVisitante.hidden = true;

        limparSugestoes(sugestoesAlunos);
        limparSugestoes(sugestoesVisitantes);

        limparMensagem();
        atualizarBotao();
    });

    // Busca alunos da turma selecionada
    async function buscarAlunos() {
        const busca = nomeAluno.value.trim();

        alunoSelecionado.value = "";
        limparSugestoes(sugestoesAlunos);
        atualizarBotao();

        if (busca.length < 2 || !turma.value) return;

        const { data, error } = await supabaseClient.rpc(
            "buscar_alunos_presenca",
            {
                p_turma_id: turma.value,
                p_busca: busca
            }
        );

        if (error) {
            console.error("Erro ao buscar alunos:", error);
            mostrarMensagem("Não foi possível buscar os alunos.");
            return;
        }

        if (nomeAluno.value.trim() !== busca) return;

        if (!data || data.length === 0) {
            sugestoesAlunos.textContent = "Nenhum aluno encontrado nesta turma.";
            return;
        }

        data.forEach((item) => {
            criarSugestao(sugestoesAlunos, item, (aluno) => {
                nomeAluno.value = aluno.nome;
                alunoSelecionado.value = aluno.id;
                limparMensagem();
                atualizarBotao();
            });
        });
    }

    nomeAluno.addEventListener("input", () => {
        limparMensagem();
        clearTimeout(temporizadorAluno);

        temporizadorAluno = setTimeout(buscarAlunos, 300);
    });

    // Busca visitantes já cadastrados
    async function buscarVisitantes() {
        const busca = nomeVisitante.value.trim();

        visitanteSelecionado.value = "";
        limparSugestoes(sugestoesVisitantes);

        dadosNovoVisitante.hidden = busca.length < 2;

        atualizarBotao();

        if (busca.length < 2) return;

        const { data, error } = await supabaseClient.rpc(
            "buscar_visitantes_presenca",
            {
                p_busca: busca
            }
        );

        if (error) {
            console.error("Erro ao buscar visitantes:", error);
            mostrarMensagem("Não foi possível buscar os visitantes.");
            return;
        }

        if (nomeVisitante.value.trim() !== busca) return;

        if (!data || data.length === 0) {
            sugestoesVisitantes.textContent =
                "Nenhum visitante encontrado. Preencha os dados para cadastrar.";
            return;
        }

        data.forEach((item) => {
            criarSugestao(sugestoesVisitantes, item, (visitante) => {
                nomeVisitante.value = visitante.nome;
                visitanteSelecionado.value = visitante.id;

                dadosNovoVisitante.hidden = true;
                nascimentoVisitante.value = "";
                sexoVisitante.value = "";

                mostrarMensagem("Visitante já cadastrado. Confirme sua presença.", true);
                atualizarBotao();
            });
        });
    }

    nomeVisitante.addEventListener("input", () => {
        limparMensagem();
        clearTimeout(temporizadorVisitante);

        temporizadorVisitante = setTimeout(buscarVisitantes, 300);
    });

    nascimentoVisitante.addEventListener("change", atualizarBotao);
    sexoVisitante.addEventListener("change", atualizarBotao);

    // Registra presença
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        limparMensagem();

        if (!turma.value || !tipoCadastro.value) {
            mostrarMensagem("Selecione a turma e o tipo de cadastro.");
            return;
        }

        botaoConfirmar.disabled = true;
        botaoConfirmar.textContent = "Registrando...";

        let data;
        let error;

        try {
            if (tipoCadastro.value === "aluno") {
                if (!alunoSelecionado.value) {
                    mostrarMensagem("Selecione seu nome na lista.");
                    return;
                }

                const resposta = await supabaseClient.rpc(
                    "registrar_presenca_aluno",
                    {
                        p_turma_id: turma.value,
                        p_aluno_id: alunoSelecionado.value
                    }
                );

                data = resposta.data;
                error = resposta.error;
            }

            if (tipoCadastro.value === "visitante") {
                if (visitanteSelecionado.value) {
                    const resposta = await supabaseClient.rpc(
                        "registrar_presenca_visitante",
                        {
                            p_turma_id: turma.value,
                            p_visitante_id: visitanteSelecionado.value
                        }
                    );

                    data = resposta.data;
                    error = resposta.error;

                } else {
                    const resposta = await supabaseClient.rpc(
                        "cadastrar_visitante_presenca",
                        {
                            p_turma_id: turma.value,
                            p_nome: nomeVisitante.value.trim(),
                            p_nascimento: nascimentoVisitante.value,
                            p_sexo: sexoVisitante.value
                        }
                    );

                    data = resposta.data;
                    error = resposta.error;
                }
            }

            if (error) {
                console.error("Erro ao registrar presença:", error);
                mostrarMensagem("Não foi possível registrar a presença. Tente novamente.");
                return;
            }

            const resultado = Array.isArray(data) ? data[0] : data;

            if (resultado.status === "sucesso") {
                mostrarMensagem(resultado.message, true);

                form.reset();

                alunoSelecionado.value = "";
                visitanteSelecionado.value = "";

                areaAluno.hidden = true;
                areaVisitante.hidden = true;
                dadosNovoVisitante.hidden = true;

                limparSugestoes(sugestoesAlunos);
                limparSugestoes(sugestoesVisitantes);

            } else {
                mostrarMensagem(resultado.message || "Não foi possível registrar a presença.");
            }

        } catch (erro) {
            console.error("Erro inesperado:", erro);
            mostrarMensagem("Ocorreu um erro inesperado. Tente novamente.");

        } finally {
            botaoConfirmar.textContent = "Confirmar presença";
            atualizarBotao();
        }
    });

    carregarTurmas();
});
