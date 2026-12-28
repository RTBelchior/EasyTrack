package com.example.easytrack

import android.content.ClipDescription
import android.os.Bundle
import android.view.DragEvent
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder

/** Modo jogo: Campo tático com posições fixas, substitutos no banco e ações. */
class JogoFragment : Fragment(R.layout.fragment_jogo) {

    private val ouvinte: () -> Unit = { atualizar() }

    private lateinit var tvRelogio: TextView
    private lateinit var btnJogo: MaterialButton
    private lateinit var tvGolos: TextView
    private lateinit var adapterBanco: JogadorAdapter

    private lateinit var slotGK: TextView
    private lateinit var slotFixo: TextView
    private lateinit var slotAlaE: TextView
    private lateinit var slotAlaD: TextView
    private lateinit var slotPivo: TextView

    // Posições táticas em campo
    private var posGK: JogadorAoVivo? = null
    private var posFixo: JogadorAoVivo? = null
    private var posAlaE: JogadorAoVivo? = null
    private var posAlaD: JogadorAoVivo? = null
    private var posPivo: JogadorAoVivo? = null

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        tvRelogio = view.findViewById(R.id.tvRelogio)
        btnJogo = view.findViewById(R.id.btnJogo)
        tvGolos = view.findViewById(R.id.tvGolos)

        slotGK = view.findViewById(R.id.slotGK)
        slotFixo = view.findViewById(R.id.slotFixo)
        slotAlaE = view.findViewById(R.id.slotAlaE)
        slotAlaD = view.findViewById(R.id.slotAlaD)
        slotPivo = view.findViewById(R.id.slotPivo)

        val rvBanco = view.findViewById<RecyclerView>(R.id.rvBanco)
        rvBanco.layoutManager = LinearLayoutManager(requireContext())
        
        adapterBanco = JogadorAdapter(Simulador.jogadores.filter { !it.emCampo }.toMutableList()) { jogadorBanco ->
            mostrarAcoesBanco(jogadorBanco)
        }
        rvBanco.adapter = adapterBanco

        btnJogo.setOnClickListener {
            Simulador.jogoAtivo = !Simulador.jogoAtivo
            atualizar()
        }
        view.findViewById<View>(R.id.btnEventos).setOnClickListener { mostrarEventos() }
        view.findViewById<View>(R.id.btnConvocatoria).setOnClickListener { mostrarDialogoConvocatoriaEEquipa() }
    }

    override fun onStart() {
        super.onStart()
        Simulador.ouvintes.add(ouvinte)
        atualizar()
    }

    override fun onStop() {
        Simulador.ouvintes.remove(ouvinte)
        super.onStop()
    }

    private fun garantirPosicoesIniciais() {
        if (posGK == null && posFixo == null && posAlaE == null && posAlaD == null && posPivo == null) {
            val emCampo = Simulador.jogadores.filter { it.emCampo }
            if (emCampo.size >= 5) {
                posGK = emCampo[0]
                posFixo = emCampo[1]
                posAlaE = emCampo[2]
                posAlaD = emCampo[3]
                posPivo = emCampo[4]
            }
        }
    }

    private fun atualizar() {
        garantirPosicoesIniciais()

        val tempo = Simulador.formatar(Simulador.segundosJogo)
        tvRelogio.text = "${if (Simulador.jogoAtivo) "Ao vivo" else "Parado"} · $tempo"
        btnJogo.text = when {
            Simulador.jogoAtivo -> "Pausar"
            Simulador.segundosJogo == 0 -> "Iniciar"
            else -> "Retomar"
        }
        tvGolos.text = Simulador.golos().toString()

        // Sincronizar estado emCampo de todos los jogadores com base nas 5 posições ativas
        val emCampoSet = listOfNotNull(posGK, posFixo, posAlaE, posAlaD, posPivo).toSet()
        Simulador.jogadores.forEach { it.emCampo = it in emCampoSet }

        // Atualizar lista do banco mantendo a posição de scroll
        val suplentes = Simulador.jogadores.filter { !it.emCampo }
        adapterBanco.atualizarDados(suplentes)

        // Atualizar cada slot tático no campo
        atualizarSlot(slotGK, "Guarda-Redes", posGK) { posGK = it }
        atualizarSlot(slotFixo, "Fixo", posFixo) { posFixo = it }
        atualizarSlot(slotAlaE, "Ala Esquerdo", posAlaE) { posAlaE = it }
        atualizarSlot(slotAlaD, "Ala Direito", posAlaD) { posAlaD = it }
        atualizarSlot(slotPivo, "Pivô", posPivo) { posPivo = it }
    }

    private fun atualizarSlot(slot: TextView, nomePosicao: String, jogador: JogadorAoVivo?, setJogador: (JogadorAoVivo?) -> Unit) {
        if (jogador != null) {
            slot.visibility = View.VISIBLE
            slot.text = "#${jogador.jogador.numero} ${jogador.jogador.nome.substringBefore(" ")}\n(${nomePosicao}) · ${jogador.fc} bpm"
            slot.setOnClickListener { mostrarAcoesCampo(jogador, nomePosicao, setJogador) }
            configurarDragAndDrop(slot, setJogador)
        } else {
            slot.visibility = View.VISIBLE
            slot.text = "Vazio\n(${nomePosicao})"
            slot.setOnClickListener(null)
            configurarDragAndDrop(slot, setJogador)
        }
    }

    private fun configurarDragAndDrop(slot: TextView, setJogador: (JogadorAoVivo?) -> Unit) {
        slot.setOnDragListener { v, event ->
            when (event.action) {
                DragEvent.ACTION_DRAG_STARTED -> {
                    event.clipDescription.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN)
                }
                DragEvent.ACTION_DRAG_ENTERED -> {
                    v.scaleX = 1.1f
                    v.scaleY = 1.1f
                    true
                }
                DragEvent.ACTION_DRAG_EXITED, DragEvent.ACTION_DRAG_ENDED -> {
                    v.scaleX = 1.0f
                    v.scaleY = 1.0f
                    true
                }
                DragEvent.ACTION_DROP -> {
                    v.scaleX = 1.0f
                    v.scaleY = 1.0f
                    val item = event.clipData.getItemAt(0)
                    val numeroStr = item.text.toString()
                    val numero = numeroStr.toIntOrNull()
                    if (numero != null) {
                        val suplente = Simulador.jogadores.find { !it.emCampo && it.jogador.numero == numero }
                        if (suplente != null) {
                            suplente.emCampo = true
                            setJogador(suplente)
                            Simulador.registarEvento("Entrou em campo", suplente)
                            atualizar()
                        }
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun mostrarAcoesCampo(l: JogadorAoVivo, nomePosicao: String, setJogador: (JogadorAoVivo?) -> Unit) {
        val acoes = arrayOf(
            "Golo",
            "Assistência",
            "Cartão amarelo",
            "Cartão vermelho",
            "Ir para o banco (Substituir)"
        )
        MaterialAlertDialogBuilder(requireContext())
            .setTitle("#${l.jogador.numero} · ${l.jogador.nome} ($nomePosicao)")
            .setItems(acoes) { _, i ->
                when (i) {
                    4 -> {
                        l.emCampo = false
                        setJogador(null)
                        Simulador.registarEvento("Saiu para o banco", l)
                    }
                    else -> {
                        Simulador.registarEvento(acoes[i], l)
                    }
                }
                atualizar()
            }
            .show()
    }

    private fun mostrarAcoesBanco(l: JogadorAoVivo) {
        val nomes = arrayOf(
            "Guarda-Redes" + (posGK?.let { " [Atual: #${it.jogador.numero} ${it.jogador.nome.substringBefore(" ")}]" } ?: " [Vazio]"),
            "Fixo" + (posFixo?.let { " [Atual: #${it.jogador.numero} ${it.jogador.nome.substringBefore(" ")}]" } ?: " [Vazio]"),
            "Ala Esquerdo" + (posAlaE?.let { " [Atual: #${it.jogador.numero} ${it.jogador.nome.substringBefore(" ")}]" } ?: " [Vazio]"),
            "Ala Direito" + (posAlaD?.let { " [Atual: #${it.jogador.numero} ${it.jogador.nome.substringBefore(" ")}]" } ?: " [Vazio]"),
            "Pivô" + (posPivo?.let { " [Atual: #${it.jogador.numero} ${it.jogador.nome.substringBefore(" ")}]" } ?: " [Vazio]")
        )

        MaterialAlertDialogBuilder(requireContext())
            .setTitle("Colocar #${l.jogador.numero} · ${l.jogador.nome}")
            .setMessage("Escolhe a posição tática exata para este jogador:")
            .setItems(nomes) { _, index ->
                l.emCampo = true
                when (index) {
                    0 -> posGK = l
                    1 -> posFixo = l
                    2 -> posAlaE = l
                    3 -> posAlaD = l
                    4 -> posPivo = l
                }
                Simulador.registarEvento("Entrou em campo", l)
                atualizar()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun mostrarDialogoConvocatoriaEEquipa() {
        val nomesJogadores = Simulador.jogadores.map { "#${it.jogador.numero} ${it.jogador.nome} (${it.jogador.posicao})" }.toTypedArray()
        val selecionados = BooleanArray(Simulador.jogadores.size) { j ->
            j in listOfNotNull(posGK, posFixo, posAlaE, posAlaD, posPivo).map { Simulador.jogadores.indexOf(it) }
        }

        MaterialAlertDialogBuilder(requireContext())
            .setTitle("Convocatória e Equipa Inicial")
            .setMessage("Seleciona os 5 jogadores da equipa inicial para o campo:")
            .setMultiChoiceItems(nomesJogadores, selecionados) { _, index, isChecked ->
                selecionados[index] = isChecked
            }
            .setPositiveButton("Confirmar Equipa") { _, _ ->
                val novosEmCampo = mutableListOf<JogadorAoVivo>()
                selecionados.indices.forEach { i ->
                    if (selecionados[i]) {
                        novosEmCampo.add(Simulador.jogadores[i])
                    }
                }
                if (novosEmCampo.size < 5) {
                    Toast.makeText(requireContext(), "Tens de selecionar pelo menos 5 jogadores!", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                posGK = novosEmCampo.getOrNull(0)
                posFixo = novosEmCampo.getOrNull(1)
                posAlaE = novosEmCampo.getOrNull(2)
                posAlaD = novosEmCampo.getOrNull(3)
                posPivo = novosEmCampo.getOrNull(4)
                atualizar()
                Toast.makeText(requireContext(), "Equipa inicial definida!", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun mostrarEventos() {
        val texto = if (Simulador.eventos.isEmpty()) {
            "Ainda não há eventos."
        } else {
            Simulador.eventos.asReversed().joinToString("\n") {
                "${it.minuto}' · ${it.tipo} · ${it.jogador.nome}"
            }
        }
        MaterialAlertDialogBuilder(requireContext())
            .setTitle("Eventos do jogo")
            .setMessage(texto)
            .setPositiveButton("Fechar", null)
            .show()
    }
}
