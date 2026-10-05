#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xml2altimetria.py

Genera el perfil altimétrico (xml/altimetria.svg) de una etapa descrita
en XML (validado contra etapa.xsd, espacio de nombres
http://www.uniovi.es), al estilo de los perfiles de un libro de ruta:
una silueta rellena en rojo/naranja que cierra hasta el eje X ("efecto
suelo"), con los puertos de montaña y los sprints señalados mediante
una línea guía y un texto vertical, y ejes graduados en distancia (X)
y altitud (Y).

Toda la lectura del XML se hace con xml.etree.ElementTree usando
expresiones XPath (con el namespace http://www.uniovi.es registrado),
nunca accediendo a los hijos por posición.

Uso:
    python xml2altimetria.py [entrada.xml] [salida.svg]

Por defecto: xml/etapaEsquema.xml -> xml/altimetria.svg (rutas
relativas a la carpeta donde vive este script).
"""

import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


class Svg:
    """Clase única del ejercicio: lee la etapa con XPath, calcula el
    perfil altimétrico y construye/escribe el documento SVG resultante.
    Todo el comportamiento vive en métodos de esta clase."""

    # Espacio de nombres del XML de entrada
    NS_ETAPA = "http://www.uniovi.es"

    # --- Geometría del lienzo SVG ---
    ANCHO = 1100
    ALTO = 560
    MARGEN_IZQ = 80
    MARGEN_DER = 40
    MARGEN_SUP = 170   # hueco para las etiquetas verticales de puertos/sprints
    MARGEN_INF = 70
    ALTO_PLOT = ALTO - MARGEN_SUP - MARGEN_INF

    PASO_Y_REJILLA = 500   # marcas del eje Y cada 500 m
    PASO_X_REJILLA = 20    # marcas del eje X cada 20 km
    SEPARACION_MIN_ETIQUETAS = 16  # px mínimos entre dos etiquetas verticales

    # --- Colores ---
    COLOR_FONDO = "#ffffff"
    COLOR_DEGRADADO_SUP = "#b30000"   # rojo oscuro (parte alta del perfil)
    COLOR_DEGRADADO_INF = "#ff8c1a"   # naranja (parte baja del perfil)
    COLOR_BORDE_PERFIL = "#7a1300"
    COLOR_EJES = "#333333"
    COLOR_REJILLA = "#dddddd"
    COLOR_GUIA_HITO = "#555555"
    COLOR_TEXTO_HITO = "#222222"
    COLOR_MARCADOR_HITO = "#222222"

    ABREV_CATEGORIA = {
        "primera": "1ª cat.",
        "segunda": "2ª cat.",
        "tercera": "3ª cat.",
        "especial": "cat. especial",
    }
    ABREV_SPRINT = {
        "intermedio": "Sprint int.",
        "bonificado": "Sprint bon.",
    }

    def __init__(self, xml_entrada, svg_salida):
        self.xml_entrada = Path(xml_entrada)
        self.svg_salida = Path(svg_salida)
        self.ns = {"u": self.NS_ETAPA}
        self.root = None

        self.nombre_etapa = "Etapa"
        self.perfil = []            # todos los puntos, ordenados por distancia
        self.hitos_destacados = []  # solo puertos y sprints (para las etiquetas)
        self.distancia_max = 0.0
        self.altitud_max_escala = 0.0

    # ------------------------------------------------------------------
    # 1) Carga del XML
    # ------------------------------------------------------------------

    def cargar(self):
        arbol = ET.parse(self.xml_entrada)
        self.root = arbol.getroot()
        return self

    # ------------------------------------------------------------------
    # 2) Utilidades de lectura por XPath
    # ------------------------------------------------------------------

    def _texto(self, contexto, expr_xpath):
        elemento = contexto.find(expr_xpath, self.ns)
        if elemento is None or elemento.text is None:
            return None
        return elemento.text.strip()

    # ------------------------------------------------------------------
    # 3) Extracción del perfil (distancia, altitud) vía XPath
    # ------------------------------------------------------------------

    def extraer_nombre_etapa(self):
        self.nombre_etapa = self._texto(self.root, "u:nombre") or "Etapa"
        return self

    def extraer_salida(self):
        """XPath directo: u:coordenadasSalida. Distancia = 0 km."""
        nodo = self.root.find("u:coordenadasSalida", self.ns)
        alt = float(self._texto(nodo, "u:altitud"))
        self.perfil.append({"distancia": 0.0, "altitud": alt, "tipo": "salida"})
        return self

    def extraer_llegada(self):
        """XPath directo: u:coordenadasLlegada. Distancia = u:longitud (total)."""
        nodo = self.root.find("u:coordenadasLlegada", self.ns)
        alt = float(self._texto(nodo, "u:altitud"))
        dist = float(self._texto(self.root, "u:longitud"))
        self.perfil.append({"distancia": dist, "altitud": alt, "tipo": "llegada"})
        return self

    def extraer_puertos(self):
        """XPath con ruta compuesta: u:hitos/u:puertoMontana."""
        for puerto in self.root.findall("u:hitos/u:puertoMontana", self.ns):
            alt = float(self._texto(puerto, "u:altitud"))
            dist = float(self._texto(puerto, "u:distancia"))
            categoria = puerto.get("categoria")
            self.perfil.append({
                "distancia": dist, "altitud": alt, "tipo": "puerto",
                "categoria": categoria, "nombre": None,
            })
        return self

    def extraer_sprints(self):
        """XPath con predicado de atributo: u:hitos/u:sprint[@tipo='...']."""
        for tipo in ("intermedio", "bonificado"):
            expr = f"u:hitos/u:sprint[@tipo='{tipo}']"
            for sprint in self.root.findall(expr, self.ns):
                alt = float(self._texto(sprint, "u:altitud"))
                dist = float(self._texto(sprint, "u:distancia"))
                self.perfil.append({
                    "distancia": dist, "altitud": alt, "tipo": "sprint",
                    "categoria": tipo, "nombre": None,
                })
        return self

    def extraer_puntos_anonimos(self):
        """XPath con ruta compuesta: u:puntosAnonimos/u:punto."""
        for punto in self.root.findall("u:puntosAnonimos/u:punto", self.ns):
            alt = float(self._texto(punto, "u:altitud"))
            dist = float(self._texto(punto, "u:distancia"))
            self.perfil.append({"distancia": dist, "altitud": alt, "tipo": "punto"})
        return self

    def extraer_perfil(self):
        """Orquesta toda la extracción, ordena por distancia y separa
        los hitos destacados (puertos y sprints) para las etiquetas."""
        self.extraer_nombre_etapa()
        self.extraer_salida()
        self.extraer_puertos()
        self.extraer_sprints()
        self.extraer_puntos_anonimos()
        self.extraer_llegada()

        self.perfil.sort(key=lambda p: p["distancia"])
        self.hitos_destacados = [p for p in self.perfil if p["tipo"] in ("puerto", "sprint")]

        self.distancia_max = self.perfil[-1]["distancia"]
        altitud_maxima = max(p["altitud"] for p in self.perfil)
        self.altitud_max_escala = math.ceil(altitud_maxima / self.PASO_Y_REJILLA) * self.PASO_Y_REJILLA
        return self

    # ------------------------------------------------------------------
    # 4) Transformación de coordenadas de datos a píxeles
    # ------------------------------------------------------------------

    def x_px(self, distancia_km):
        ancho_plot = self.ANCHO - self.MARGEN_IZQ - self.MARGEN_DER
        proporcion = distancia_km / self.distancia_max
        return self.MARGEN_IZQ + proporcion * ancho_plot

    def y_px(self, altitud_m):
        proporcion = altitud_m / self.altitud_max_escala
        return (self.MARGEN_SUP + self.ALTO_PLOT) - proporcion * self.ALTO_PLOT

    def y_base(self):
        """Línea del eje X (altitud 0), donde se cierra el relleno."""
        return self.y_px(0)

    # ------------------------------------------------------------------
    # 5) Construcción del documento SVG (xml.etree)
    # ------------------------------------------------------------------

    @staticmethod
    def _sub(padre, etiqueta, texto=None, **atributos):
        atributos = {k.replace("_", "-"): str(v) for k, v in atributos.items()}
        elemento = ET.SubElement(padre, etiqueta, atributos)
        if texto is not None:
            elemento.text = texto
        return elemento

    def _dibujar_definiciones(self, svg):
        defs = self._sub(svg, "defs")
        gradiente = self._sub(defs, "linearGradient", id="degradadoPerfil",
                               x1="0", y1="0", x2="0", y2="1")
        self._sub(gradiente, "stop", offset="0%", stop_color=self.COLOR_DEGRADADO_SUP)
        self._sub(gradiente, "stop", offset="100%", stop_color=self.COLOR_DEGRADADO_INF)

    def _dibujar_fondo_y_titulo(self, svg):
        self._sub(svg, "rect", x="0", y="0", width=self.ANCHO, height=self.ALTO,
                   fill=self.COLOR_FONDO)
        self._sub(svg, "text", f"Perfil altimétrico — {self.nombre_etapa}",
                   x=self.ANCHO / 2, y=24, text_anchor="middle",
                   font_family="Arial, sans-serif", font_size="16",
                   font_weight="bold", fill=self.COLOR_EJES)

    def _dibujar_rejilla_eje_y(self, svg):
        """Marcas horizontales de altitud (eje Y)."""
        altitud = 0
        while altitud <= self.altitud_max_escala:
            y = self.y_px(altitud)
            self._sub(svg, "line",
                      x1=self.MARGEN_IZQ, y1=y, x2=self.ANCHO - self.MARGEN_DER, y2=y,
                      stroke=self.COLOR_REJILLA, stroke_width="1")
            self._sub(svg, "text", f"{altitud} m",
                      x=self.MARGEN_IZQ - 10, y=y + 4, text_anchor="end",
                      font_family="Arial, sans-serif", font_size="11",
                      fill=self.COLOR_EJES)
            altitud += self.PASO_Y_REJILLA

    def _marcas_eje_x(self):
        """Lista de distancias (km) a marcar en el eje X: 0, 20, 40... y
        además, siempre, la distancia total de la etapa."""
        marcas = list(range(0, int(self.distancia_max) + 1, self.PASO_X_REJILLA))
        if not marcas or abs(marcas[-1] - self.distancia_max) > 0.05:
            marcas.append(self.distancia_max)
        return marcas

    def _dibujar_eje_x(self, svg):
        base = self.y_base()
        self._sub(svg, "line", x1=self.MARGEN_IZQ, y1=base,
                   x2=self.ANCHO - self.MARGEN_DER, y2=base,
                   stroke=self.COLOR_EJES, stroke_width="1.5")

        for marca_km in self._marcas_eje_x():
            x = self.x_px(marca_km)
            self._sub(svg, "line", x1=x, y1=base, x2=x, y2=base + 6,
                       stroke=self.COLOR_EJES, stroke_width="1.5")
            etiqueta = f"{marca_km:g}"
            self._sub(svg, "text", f"{etiqueta} km",
                       x=x, y=base + 22, text_anchor="middle",
                       font_family="Arial, sans-serif", font_size="11",
                       fill=self.COLOR_EJES)

    def _dibujar_perfil_relleno(self, svg):
        """Polígono que sigue distancia/altitud de todos los puntos y se
        cierra hacia abajo hasta el eje X ("efecto suelo")."""
        base = self.y_base()
        puntos = [f"{self.x_px(self.perfil[0]['distancia'])},{base}"]
        for p in self.perfil:
            puntos.append(f"{self.x_px(p['distancia'])},{self.y_px(p['altitud'])}")
        puntos.append(f"{self.x_px(self.perfil[-1]['distancia'])},{base}")

        self._sub(svg, "polygon", points=" ".join(puntos),
                   fill="url(#degradadoPerfil)",
                   stroke=self.COLOR_BORDE_PERFIL, stroke_width="2",
                   stroke_linejoin="round")

    def _etiqueta_hito(self, hito):
        if hito["tipo"] == "puerto":
            texto = self.ABREV_CATEGORIA.get(hito["categoria"], hito["categoria"])
        else:
            texto = self.ABREV_SPRINT.get(hito["categoria"], hito["categoria"])
        if hito.get("nombre"):
            texto = f"{texto} ({hito['nombre']})"
        return f"{texto} · {hito['altitud']:.0f} m"

    def _dibujar_etiquetas_hitos(self, svg):
        """Para cada puerto y sprint: marcador en su posición real, línea
        guía discontinua y texto vertical (rotado -90°) indicando su
        posición. Cuando dos hitos caen muy juntos (p.ej. un puerto y un
        sprint en el mismo punto kilométrico), la etiqueta se separa
        horizontalmente y la línea guía queda en diagonal hasta ella,
        para que ambos textos sigan siendo legibles."""
        y_guia_sup = self.MARGEN_SUP - 8
        x_texto_anterior = None

        for hito in self.hitos_destacados:
            x_real = self.x_px(hito["distancia"])
            y_perfil = self.y_px(hito["altitud"])

            x_texto = x_real
            if (x_texto_anterior is not None
                    and (x_texto - x_texto_anterior) < self.SEPARACION_MIN_ETIQUETAS):
                x_texto = x_texto_anterior + self.SEPARACION_MIN_ETIQUETAS
            x_texto_anterior = x_texto

            self._sub(svg, "line", x1=x_real, y1=y_perfil, x2=x_texto, y2=y_guia_sup,
                       stroke=self.COLOR_GUIA_HITO, stroke_width="1",
                       stroke_dasharray="4,3")
            self._sub(svg, "circle", cx=x_real, cy=y_perfil, r="4",
                       fill=self.COLOR_MARCADOR_HITO)

            texto = self._sub(svg, "text", self._etiqueta_hito(hito),
                               x=x_texto + 4, y=y_guia_sup,
                               text_anchor="start",
                               font_family="Arial, sans-serif", font_size="11",
                               font_weight="bold", fill=self.COLOR_TEXTO_HITO)
            texto.set("transform", f"rotate(-90 {x_texto + 4} {y_guia_sup})")

    def construir_svg(self):
        svg = ET.Element("svg", {
            "xmlns": "http://www.w3.org/2000/svg",
            "width": str(self.ANCHO),
            "height": str(self.ALTO),
            "viewBox": f"0 0 {self.ANCHO} {self.ALTO}",
        })

        self._dibujar_definiciones(svg)
        self._dibujar_fondo_y_titulo(svg)
        self._dibujar_rejilla_eje_y(svg)
        self._dibujar_perfil_relleno(svg)
        self._dibujar_etiquetas_hitos(svg)
        self._dibujar_eje_x(svg)

        return svg

    # ------------------------------------------------------------------
    # 6) Escritura a disco
    # ------------------------------------------------------------------

    def guardar(self):
        svg = self.construir_svg()
        arbol = ET.ElementTree(svg)
        ET.indent(arbol, space="  ")
        arbol.write(self.svg_salida, encoding="UTF-8", xml_declaration=True)
        return self

    # ------------------------------------------------------------------
    # 7) Orquestación
    # ------------------------------------------------------------------

    def generar(self):
        self.cargar()
        self.extraer_perfil()
        self.guardar()
        print(
            f"Generado '{self.svg_salida}' con {len(self.perfil)} puntos de perfil "
            f"({len(self.hitos_destacados)} hitos etiquetados: puertos y sprints), "
            f"distancia total {self.distancia_max:.1f} km, "
            f"escala de altitud hasta {self.altitud_max_escala:.0f} m."
        )
        return self


def main():
    base = Path(__file__).resolve().parent
    entrada = Path(sys.argv[1]) if len(sys.argv) > 1 else base / "etapaEsquema.xml"
    salida = Path(sys.argv[2]) if len(sys.argv) > 2 else base / "altimetria.svg"
    Svg(entrada, salida).generar()


if __name__ == "__main__":
    main()
