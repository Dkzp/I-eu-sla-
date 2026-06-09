const Mensagem = require('../models/Mensagem');
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

exports.enviarMensagem = async (req, res) => {
    try {
        const { pergunta } = req.body;
        if (!pergunta) return res.status(400).json({ erro: "Envie uma pergunta." });

        // Busca histórico para a memória
        const historicoBruto = await Mensagem.find().sort({ dataHora: 1 }).limit(20).lean();
        const historicoLimpo = historicoBruto.map(msg => ({
            role: msg.role === "model" ? "model" : "user",
            parts: [{ text: msg.parts[0].text }]
        }));

        const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });
        const chat = model.startChat({ history: historicoLimpo });

        const result = await chat.sendMessage(pergunta);
        const respostaDaIA = result.response.text();

        // Salva no banco
        await Mensagem.create([
            { role: "user", parts: [{ text: pergunta }] },
            { role: "model", parts: [{ text: respostaDaIA }] }
        ]);

        return res.status(200).json({ sucesso: true, resposta: respostaDaIA });
    } catch (erro) {
        console.error("Erro no chat:", erro);
        return res.status(500).json({ erro: "Erro na IA: " + erro.message });
    }
};

exports.limparHistorico = async (req, res) => {
    try {
        await Mensagem.deleteMany({});
        res.status(200).json({ mensagem: "Memória apagada com sucesso!" });
    } catch (err) {
        res.status(500).json({ erro: "Erro ao limpar banco." });
    }
};