package com.example.easytrack

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.util.AttributeSet
import android.view.View
import androidx.core.content.ContextCompat
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.ColorUtils

/** Gráfico simples da frequência cardíaca com as faixas de zona. */
class GraficoFcView(context: Context, attrs: AttributeSet? = null) : View(context, attrs) {

    private val d = resources.displayMetrics.density
    private val capacidade = 60
    private var pontos: List<Int> = emptyList()
    private var fcMax = 195

    private val corVermelho = ContextCompat.getColor(context, R.color.vermelho)
    private val corLaranja = ContextCompat.getColor(context, R.color.laranja)
    private val corVerde = ContextCompat.getColor(context, R.color.verde)

    private val pLinha = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = 2.5f * d
        strokeJoin = Paint.Join.ROUND
        strokeCap = Paint.Cap.ROUND
    }
    private val pBanda = Paint()
    private val pGrelha = Paint().apply {
        color = 0xFF222833.toInt()
        strokeWidth = 1f * d
    }
    private val pTexto = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFF8A93A3.toInt()
        textSize = 12f * d
        textAlign = Paint.Align.RIGHT
        typeface = ResourcesCompat.getFont(context, R.font.barlowcondensed_semibold)
    }
    private val pPonto = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
    private val caminho = Path()

    fun definir(valores: List<Int>, fcMax: Int) {
        pontos = ArrayList(valores)
        this.fcMax = fcMax
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val esq = 34f * d
        val dir = width - (6f * d)
        val topo = 8f * d
        val base = height - (8f * d)

        fun y(v: Float): Float = topo + (200f - v.coerceIn(100f, 200f)) / 100f * (base - topo)

        // Faixas de zona
        pBanda.color = ColorUtils.setAlphaComponent(corVermelho, 30)
        canvas.drawRect(esq, topo, dir, y(0.9f * fcMax), pBanda)
        pBanda.color = ColorUtils.setAlphaComponent(corLaranja, 24)
        canvas.drawRect(esq, y(0.9f * fcMax), dir, y(0.8f * fcMax), pBanda)
        pBanda.color = ColorUtils.setAlphaComponent(corVerde, 24)
        canvas.drawRect(esq, y(0.8f * fcMax), dir, base, pBanda)

        // Grelha e valores
        for (v in intArrayOf(190, 170, 150, 130, 110)) {
            val yy = y(v.toFloat())
            canvas.drawLine(esq, yy, dir, yy, pGrelha)
            canvas.drawText(v.toString(), esq - 6f * d, yy + 4f * d, pTexto)
        }

        // Linha
        if (pontos.size < 2) return
        val passo = (dir - esq) / (capacidade - 1)
        caminho.reset()
        pontos.forEachIndexed { i, v ->
            val px = esq + i * passo
            if (i == 0) caminho.moveTo(px, y(v.toFloat())) else caminho.lineTo(px, y(v.toFloat()))
        }
        canvas.drawPath(caminho, pLinha)
        val ultimo = pontos.size - 1
        canvas.drawCircle(esq + ultimo * passo, y(pontos[ultimo].toFloat()), 4.5f * d, pPonto)
    }
}
