package com.example.easytrack

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

/** Lista das sessões anteriores (dados de exemplo). */
class HistoricoFragment : Fragment(R.layout.fragment_historico) {

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val rv = view.findViewById<RecyclerView>(R.id.rvSessoes)
        rv.layoutManager = LinearLayoutManager(requireContext())
        rv.adapter = SessaoAdapter(Dados.sessoes)
    }

    private class SessaoAdapter(private val lista: List<SessaoResumo>) :
        RecyclerView.Adapter<SessaoAdapter.VH>() {

        class VH(v: View) : RecyclerView.ViewHolder(v) {
            val tvTipo: TextView = v.findViewById(R.id.tvTipo)
            val tvData: TextView = v.findViewById(R.id.tvData)
            val tvTitulo: TextView = v.findViewById(R.id.tvTitulo)
            val tvDados: TextView = v.findViewById(R.id.tvDados)
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =
            VH(LayoutInflater.from(parent.context).inflate(R.layout.item_sessao, parent, false))

        override fun getItemCount(): Int = lista.size

        override fun onBindViewHolder(h: VH, position: Int) {
            val s = lista[position]
            h.tvTipo.text = s.tipo
            h.tvData.text = s.data
            h.tvTitulo.text = s.titulo
            h.tvDados.text = "FC média ${s.fcMedia} · FC máx. ${s.fcMax} · ${s.duracao}"
        }
    }
}
