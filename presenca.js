
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("formPresenca");
    const turma = document.getElementById("turma");
    const nomeAluno = document.getElementById("nomeAluno");
    const botaoConfirmar = document.getElementById("botaoConfirmar");
    const mensagem = document.getElementById("mensagemPresenca");

    // Atualiza o botão conforme o preenchimento
    function atualizarBotao() {
        botaoConfirmar.disabled = !turma.value || !nomeAluno.value.trim();
    }

    turma.addEventListener("change", atualizarBotao);
    nomeAluno.addEventListener("input", atualizarBotao);

    // Carrega as turmas cadastradas no Supabase
    async function carregarTurmas() {
        const { data, error } = await supabaseClient.rpc(
            "listar_turmas_presenca"
        );

        if (error) {
            console.error("Erro ao carregar turmas:", error);
            mensagem.textContent = "Não foi possível carregar as turmas. Tente novamente.";
            mensagem.style.color = "#984D4D";
            turma.innerHTML = '<option value="">Erro ao carregar turmas</option>';
            return;
        }

        turma.innerHTML = '<option value="">Selecione sua turma</option>';

        data.forEach((item) => {
            const opcao = document.createElement("option");
            opcao.value = item.id;
            opcao.textContent = item.nome;
            turma.appendChild(opcao);
        });
    }

    // Registra a presença
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const nome = nomeAluno.value.trim();

        if (!turma.value || !nome) {
            mensagem.textContent = "Preencha a turma e seu nome.";
            mensagem.style.color = "#984D4D";
            return;
        }

        botaoConfirmar.disabled = true;
        botaoConfirmar.textContent = "Registrando...";
        mensagem.textContent = "";

        const { data, error } = await supabaseClient.rpc(
            "registrar_presenca_publica",
            {
                p_turma_id: turma.value,
                p_nome: nome
            }
        );

        botaoConfirmar.textContent = "Confirmar presença";

        if (error) {
            console.error("Erro ao registrar presença:", error);
            mensagem.textContent = "Não foi possível registrar sua presença. Tente novamente.";
            mensagem.style.color = "#984D4D";
            atualizarBotao();
            return;
        }

        const resultado = Array.isArray(data) ? data[0] : data;

        mensagem.textContent = resultado.message;

        if (resultado.status === "sucesso") {
            mensagem.style.color = "#34734A";
            nomeAluno.value = "";
        } else {
            mensagem.style.color = "#984D4D";
        }

        atualizarBotao();
    });

    carregarTurmas();
});
