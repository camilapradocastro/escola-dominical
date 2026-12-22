
async function carregarResumo() {
    const totalAlunos = document.getElementById("totalAlunos");
    const totalTurmas = document.getElementById("totalTurmas");
    const totalPresencas = document.getElementById("totalPresencas");
const totalSolicitacoes = document.getElementById("totalSolicitacoes");
    const { data: { user }, error: erroLogin } =
        await supabaseClient.auth.getUser();

    if (erroLogin || !user) {
        window.location.href = "login.html";
        return;
    }

    const { data: perfil, error: erroPerfil } =
        await supabaseClient
            .from("perfis")
            .select("papel")
            .eq("usuario_id", user.id)
            .maybeSingle();

    if (erroPerfil || perfil?.papel !== "admin") {
        alert("Acesso permitido somente aos administradores.");
        window.location.href = "login.html";
        return;
    }

    // Conta todos os alunos cadastrados
    const { count: quantidadeAlunos, error: erroAlunos } =
        await supabaseClient
            .from("alunos")
            .select("*", { count: "exact", head: true });

    if (erroAlunos) {
        console.error("Erro ao contar alunos:", erroAlunos);
    } else {
        totalAlunos.textContent = quantidadeAlunos;
    }

    // Conta as seis turmas
    const { count: quantidadeTurmas, error: erroTurmas } =
        await supabaseClient
            .from("turmas")
            .select("*", { count: "exact", head: true });

    if (erroTurmas) {
        console.error("Erro ao contar turmas:", erroTurmas);
    } else {
        totalTurmas.textContent = quantidadeTurmas;
    }

    
    // Conta as presenças registradas no mês atual
    const { data: historico, error: erroPresencas } =
        await supabaseClient.rpc("consultar_historico_frequencia_admin");

    if (erroPresencas) {
        console.error("Erro ao consultar presenças:", erroPresencas);
        totalPresencas.textContent = "--";
    } else {
        const hoje = new Date();

        const anoAtual = hoje.getFullYear();
        const mesAtual = String(hoje.getMonth() + 1).padStart(2, "0");

        const inicioMes = `${anoAtual}-${mesAtual}-01`;
        const inicioProximoMes = new Date(
            anoAtual,
            hoje.getMonth() + 1,
            1
        ).toISOString().slice(0, 10);

        const presencasMes = (historico || []).filter(registro =>
    registro.status?.toLowerCase() === "presente" &&
    registro.data_aula >= inicioMes &&
    registro.data_aula < inicioProximoMes
        );

        totalPresencas.textContent = presencasMes.length;
    }

    // Conta solicitações de professores pendentes
const { count: quantidadeSolicitacoes, error: erroSolicitacoes } =
    await supabaseClient
        .from("solicitacoes_professores")
        .select("*", { count: "exact", head: true })
        .eq("status", "pendente");

if (erroSolicitacoes) {
    console.error("Erro ao contar solicitações:", erroSolicitacoes);
} else {
    totalSolicitacoes.textContent = quantidadeSolicitacoes;
}
}

carregarResumo();
