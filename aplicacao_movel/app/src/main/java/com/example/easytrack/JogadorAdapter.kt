package com.example.easytrack

import android.content.ClipData
import android.content.ClipDescription
import android.content.res.ColorStateList
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.widget.TextViewCompat
import androidx.recyclerview.widget.RecyclerView

class JogadorAdapter(
    private val lista: MutableList<JogadorAoVivo>,
    private val aoClicar: (JogadorAoVivo) -> Unit,
) : RecyclerView.Adapter<JogadorAdapter.VH>() {

    fun atualizarDados(novaLista: List<JogadorAoVivo>) {
        lista.clear()
        lista.addAll(novaLista)
        notifyDataSetChanged()
    }

    class VH(v: View) : RecyclerView.ViewHolder(v) {
        val tvNumero: TextView = v.findViewById(R.id.tvNumero)
        val tvNome: TextView = v.findViewById(R.id.tvNome)
        val tvDetalhe: TextView = v.findViewById(R.id.tvDetalhe)
        val tvFc: TextView = v.findViewById(R.id.tvFc)
        val tvZona: TextView = v.findViewById(R.id.tvZona)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =
        VH(LayoutInflater.from(parent.context).inflate(R.layout.item_jogador, parent, false))

    override fun getItemCount(): Int = lista.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val l = lista[position]
        val zona = Zona.de(l.fc, l.jogador.fcMax)
        val cor = ContextCompat.getColor(h.itemView.context, zona.cor)

        h.tvNumero.text = l.jogador.numero.toString()
        h.tvNome.text = l.jogador.nome
        h.tvDetalhe.text = "${if (l.emCampo) "Em campo" else "Banco"} · SpO2 ${l.spo2}% · ${formatarDecimal(l.velocidade)} km/h"
        h.tvFc.text = l.fc.toString()
        h.tvZona.text = "Zona ${zona.numero}"
        TextViewCompat.setCompoundDrawableTintList(h.tvZona, ColorStateList.valueOf(cor))
        h.itemView.alpha = if (l.emCampo) 1f else 0.6f
        h.itemView.setOnClickListener { aoClicar(l) }

        // Permitir arrastar suplentes do banco para o campo
        h.itemView.setOnLongClickListener { view ->
            if (!l.emCampo) {
                val item = ClipData.Item(l.jogador.numero.toString())
                val dragData = ClipData(
                    l.jogador.numero.toString(),
                    arrayOf(ClipDescription.MIMETYPE_TEXT_PLAIN),
                    item
                )
                val shadow = View.DragShadowBuilder(view)
                view.startDragAndDrop(dragData, shadow, l, 0)
                true
            } else {
                false
            }
        }
    }
}
