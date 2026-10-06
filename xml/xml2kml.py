#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xml2kml.py

Convierte una etapa descrita en XML (validado contra etapa.xsd, espacio
de nombres http://www.uniovi.es) en un documento KML con los hitos de la
etapa coloreados por tipo y un trazado aproximado (LineString) que une
todos los puntos en orden de distancia recorrida.

Toda la lectura del XML se hace con xml.etree.ElementTree usando
expresiones XPath (find/findall con una ruta, incluyendo rutas
compuestas y predicados de atributo), nunca accediendo a los hijos por
posición ([0], [1]...).

Uso:
    python xml2kml.py [entrada.xml] [salida.kml]

Por defecto: xml/etapaEsquema.xml -> xml/etapa.kml (rutas relativas a
la carpeta donde vive este script).
"""

import sys
import xml.etree.ElementTree as ET
from pathlib import Path


class EtapaKMLGenerator:
    """Lee una etapa en el esquema uniovi.es y genera un KML con sus
    hitos (salida/llegada, puertos de montaña, sprints y puntos
    anónimos) más el trazado aproximado de la etapa.

    Todos los pasos del proceso están modelados como métodos de esta
    clase: no hay funciones sueltas fuera de ella (salvo el `main()`
    de arranque del script).
    """

    # Espacio de nombres del XML de entrada (el XSD de la práctica)
    NS_ETAPA = "http://www.uniovi.es"

    # Espacio de nombres estándar de KML
    NS_KML = "http://www.opengis.net/kml/2.2"

    # Identificadores de estilo (y por tanto de color) usados en el KML
    ESTILO_SALIDA_LLEGADA = "estiloRojo"
    ESTILO_PUERTO = "estiloVerde"
    ESTILO_SPRINT = "estiloAzul"
    ESTILO_PUNTO = "estiloAmarillo"
    ESTILO_TRAZADO = "estiloTrazado"

    # Iconos de Google (paddle) para cada estilo de punto
    ICONOS = {
        ESTILO_SALIDA_LLEGADA: "http://maps.google.com/mapfiles/kml/paddle/red-circle.png",
        ESTILO_PUERTO: "http://maps.google.com/mapfiles/kml/paddle/grn-circle.png",
        ESTILO_SPRINT: "http://maps.google.com/mapfiles/kml/paddle/blu-circle.png",
        ESTILO_PUNTO: "http://maps.google.com/mapfiles/kml/paddle/ylw-circle.png",
    }

    # Color de la línea del trazado, en formato KML aabbggrr (naranja)
    COLOR_LINEA_TRAZADO = "ff0080ff"
    ANCHO_LINEA_TRAZADO = 4

    def __init__(self, xml_entrada, kml_salida):
        self.xml_entrada = Path(xml_entrada)
        self.kml_salida = Path(kml_salida)
        self.ns = {"u": self.NS_ETAPA}
        self.root = None
        # Cada hito es un dict: nombre, lon, lat, alt, distancia, estilo, descripcion
        self.hitos = []

    # ------------------------------------------------------------------
    # 1) Carga del XML
    # ------------------------------------------------------------------

    def cargar(self):
        """Parsea xml_entrada con ElementTree y guarda la raíz."""
        arbol = ET.parse(self.xml_entrada)
        self.root = arbol.getroot()
        return self

    # ------------------------------------------------------------------
    # 2) Utilidades de lectura por XPath
    # ------------------------------------------------------------------

    def _texto(self, contexto, expr_xpath):
        """Devuelve el texto (strip) del primer elemento que resuelve la
        expresión XPath `expr_xpath` dentro de `contexto`, o None."""
        elemento = contexto.find(expr_xpath, self.ns)
        if elemento is None or elemento.text is None:
            return None
        return elemento.text.strip()

    def _coordenadas_de(self, expr_xpath):
        """A partir de una expresión XPath que localiza un elemento con
        hijos longitudGeo/latitudGeo/altitud, devuelve (lon, lat, alt)."""
        nodo = self.root.find(expr_xpath, self.ns)
        lon = float(self._texto(nodo, "u:longitudGeo"))
        lat = float(self._texto(nodo, "u:latitudGeo"))
        alt = float(self._texto(nodo, "u:altitud"))
        return lon, lat, alt

    # ------------------------------------------------------------------
    # 3) Extracción de datos de la etapa (todo vía XPath)
    # ------------------------------------------------------------------

    def extraer_nombre_etapa(self):
        return self._texto(self.root, "u:nombre") or "Etapa"

    def extraer_distancia_total(self):
        return float(self._texto(self.root, "u:longitud"))

    def extraer_salida_y_llegada(self):
        """XPath directo: u:coordenadasSalida / u:coordenadasLlegada."""
        lon_s, lat_s, alt_s = self._coordenadas_de("u:coordenadasSalida")
        lon_l, lat_l, alt_l = self._coordenadas_de("u:coordenadasLlegada")
        distancia_total = self.extraer_distancia_total()

        self.hitos.append({
            "nombre": "Salida",
            "lon": lon_s, "lat": lat_s, "alt": alt_s,
            "distancia": 0.0,
            "estilo": self.ESTILO_SALIDA_LLEGADA,
            "descripcion": "Salida de la etapa",
        })
        self.hitos.append({
            "nombre": "Llegada",
            "lon": lon_l, "lat": lat_l, "alt": alt_l,
            "distancia": distancia_total,
            "estilo": self.ESTILO_SALIDA_LLEGADA,
            "descripcion": "Llegada de la etapa",
        })
        return self

    def extraer_puertos_montana(self):
        """XPath con ruta compuesta: u:hitos/u:puertoMontana."""
        for puerto in self.root.findall("u:hitos/u:puertoMontana", self.ns):
            lon = float(self._texto(puerto, "u:longitudGeo"))
            lat = float(self._texto(puerto, "u:latitudGeo"))
            alt = float(self._texto(puerto, "u:altitud"))
            dist = float(self._texto(puerto, "u:distancia"))
            categoria = puerto.get("categoria")
            bonificado = puerto.get("bonificado", "no")

            self.hitos.append({
                "nombre": f"Puerto de {categoria} categoría",
                "lon": lon, "lat": lat, "alt": alt, "distancia": dist,
                "estilo": self.ESTILO_PUERTO,
                "descripcion": (
                    f"Categoría: {categoria} | Bonificado: {bonificado} | "
                    f"Altitud: {alt:.0f} m"
                ),
            })
        return self

    def extraer_sprints(self):
        """XPath con predicado de atributo: u:hitos/u:sprint[@tipo='...']."""
        for tipo in ("intermedio", "bonificado"):
            expr = f"u:hitos/u:sprint[@tipo='{tipo}']"
            for sprint in self.root.findall(expr, self.ns):
                lon = float(self._texto(sprint, "u:longitudGeo"))
                lat = float(self._texto(sprint, "u:latitudGeo"))
                alt = float(self._texto(sprint, "u:altitud"))
                dist = float(self._texto(sprint, "u:distancia"))

                self.hitos.append({
                    "nombre": f"Sprint {tipo}",
                    "lon": lon, "lat": lat, "alt": alt, "distancia": dist,
                    "estilo": self.ESTILO_SPRINT,
                    "descripcion": f"Tipo de sprint: {tipo} | Altitud: {alt:.0f} m",
                })
        return self

    def extraer_puntos_anonimos(self):
        """XPath con ruta compuesta: u:puntosAnonimos/u:punto."""
        for punto in self.root.findall("u:puntosAnonimos/u:punto", self.ns):
            lon = float(self._texto(punto, "u:longitudGeo"))
            lat = float(self._texto(punto, "u:latitudGeo"))
            alt = float(self._texto(punto, "u:altitud"))
            dist = float(self._texto(punto, "u:distancia"))
            nombre = punto.get("nombre") or f"Punto km {dist:.1f}"

            self.hitos.append({
                "nombre": nombre,
                "lon": lon, "lat": lat, "alt": alt, "distancia": dist,
                "estilo": self.ESTILO_PUNTO,
                "descripcion": f"Punto anónimo a {dist:.1f} km de la salida",
            })
        return self

    def extraer_todo(self):
        """Orquesta toda la extracción y deja self.hitos ordenado por
        distancia recorrida desde la salida (para poder trazar la
        línea de la etapa en el orden correcto)."""
        self.extraer_salida_y_llegada()
        self.extraer_puertos_montana()
        self.extraer_sprints()
        self.extraer_puntos_anonimos()
        self.hitos.sort(key=lambda h: h["distancia"])
        return self

    # ------------------------------------------------------------------
    # 4) Construcción del documento KML
    # ------------------------------------------------------------------

    @staticmethod
    def _sub(padre, etiqueta, texto=None, **atributos):
        """Pequeño ayudante para crear un SubElement y, opcionalmente,
        fijar su texto en la misma línea."""
        elemento = ET.SubElement(padre, etiqueta, atributos)
        if texto is not None:
            elemento.text = texto
        return elemento

    def _crear_estilo_punto(self, document, estilo_id, href_icono):
        estilo = self._sub(document, "Style", id=estilo_id)
        icon_style = self._sub(estilo, "IconStyle")
        self._sub(icon_style, "scale", "1.1")
        icono = self._sub(icon_style, "Icon")
        self._sub(icono, "href", href_icono)

    def _crear_estilo_linea(self, document, estilo_id, color_kml, ancho):
        estilo = self._sub(document, "Style", id=estilo_id)
        line_style = self._sub(estilo, "LineStyle")
        self._sub(line_style, "color", color_kml)
        self._sub(line_style, "width", str(ancho))

    def _crear_placemark_punto(self, document, hito):
        placemark = self._sub(document, "Placemark")
        self._sub(placemark, "name", hito["nombre"])
        self._sub(placemark, "description", hito["descripcion"])
        self._sub(placemark, "styleUrl", f"#{hito['estilo']}")
        punto = self._sub(placemark, "Point")
        # clampToGround: el pin se pega al terreno y no queda enterrado
        # si la altitud del XML es menor que la del relieve real.
        self._sub(punto, "altitudeMode", "clampToGround")
        coords = f"{hito['lon']},{hito['lat']},{hito['alt']}"
        self._sub(punto, "coordinates", coords)

    def _crear_placemark_trazado(self, document):
        placemark = self._sub(document, "Placemark")
        self._sub(placemark, "name", "Trazado aproximado de la etapa")
        self._sub(placemark, "styleUrl", f"#{self.ESTILO_TRAZADO}")
        linea = self._sub(placemark, "LineString")
        self._sub(linea, "tessellate", "1")
        # clampToGround: la línea se dibuja sobre el terreno y no
        # desaparece entre las montañas (con absolute se ocultaba donde
        # la altitud del XML quedaba por debajo del relieve).
        self._sub(linea, "altitudeMode", "clampToGround")
        coords_texto = " ".join(
            f"{h['lon']},{h['lat']},{h['alt']}" for h in self.hitos
        )
        self._sub(linea, "coordinates", coords_texto)

    def construir_kml(self):
        """Construye el árbol KML completo (estilos + placemarks +
        trazado) a partir de self.hitos, ya extraído y ordenado."""
        # Declaramos el espacio de nombres KML como xmlns por defecto en
        # la raíz; como el resto de etiquetas se crean sin prefijo,
        # quedan automáticamente cualificadas bajo ese mismo namespace.
        kml = ET.Element("kml", {"xmlns": self.NS_KML})
        document = self._sub(kml, "Document")
        self._sub(document, "name", f"{self.extraer_nombre_etapa()} - hitos y trazado")
        self._sub(document, "description",
                  "Generado automáticamente por xml2kml.py a partir de etapaEsquema.xml")

        self._crear_estilo_punto(document, self.ESTILO_SALIDA_LLEGADA,
                                  self.ICONOS[self.ESTILO_SALIDA_LLEGADA])
        self._crear_estilo_punto(document, self.ESTILO_PUERTO,
                                  self.ICONOS[self.ESTILO_PUERTO])
        self._crear_estilo_punto(document, self.ESTILO_SPRINT,
                                  self.ICONOS[self.ESTILO_SPRINT])
        self._crear_estilo_punto(document, self.ESTILO_PUNTO,
                                  self.ICONOS[self.ESTILO_PUNTO])
        self._crear_estilo_linea(document, self.ESTILO_TRAZADO,
                                  self.COLOR_LINEA_TRAZADO, self.ANCHO_LINEA_TRAZADO)

        for hito in self.hitos:
            self._crear_placemark_punto(document, hito)
        self._crear_placemark_trazado(document)

        return kml

    # ------------------------------------------------------------------
    # 5) Escritura a disco
    # ------------------------------------------------------------------

    def escribir_kml(self):
        kml = self.construir_kml()
        arbol = ET.ElementTree(kml)
        ET.indent(arbol, space="  ")
        arbol.write(self.kml_salida, encoding="UTF-8", xml_declaration=True)
        return self

    # ------------------------------------------------------------------
    # 6) Orquestación
    # ------------------------------------------------------------------

    def generar(self):
        """Pipeline completo: cargar -> extraer (XPath) -> construir -> escribir."""
        self.cargar()
        self.extraer_todo()
        self.escribir_kml()
        print(
            f"Generado '{self.kml_salida}' con {len(self.hitos)} hitos "
            f"(salida, llegada, puertos, sprints y puntos anónimos) "
            f"más 1 trazado (LineString)."
        )
        return self


def main():
    base = Path(__file__).resolve().parent
    entrada = Path(sys.argv[1]) if len(sys.argv) > 1 else base / "etapaEsquema.xml"
    salida = Path(sys.argv[2]) if len(sys.argv) > 2 else base / "etapa.kml"
    EtapaKMLGenerator(entrada, salida).generar()


if __name__ == "__main__":
    main()