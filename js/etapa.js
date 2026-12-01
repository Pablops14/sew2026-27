"use strict";

class Etapa {

    #xml; // Contenido (texto) del archivo XML leído con la API File
    #documento; // Documento XML ya analizado, envuelto en un objeto jQuery
    #selector; // <input type="file"> de etapa.html

    constructor() {
        this.#selector = document.querySelector("main > input[type='file']");
        //bind() permite que this dentro de cargarArchivo sea el objeto Etapa
        //Si no se usase bind() this sería el <input> que lanza el evento
        this.#selector.addEventListener("change", this.cargarArchivo.bind(this));
    }

    cargarArchivo(evento) {
        //Solamente toma un archivo
        const archivo = evento.target.files[0];
        if (!archivo) return;

        //Solamente admite archivos XML (según el sistema el tipo es text/xml o application/xml)
        const tipoXML = /xml/;
        if (archivo.type.match(tipoXML) || archivo.name.toLowerCase().endsWith(".xml")) {
            const lector = new FileReader();
            //El evento "onload" se lleva a cabo cuando se completa con éxito la operación de lectura
            //La propiedad "result" solamente es válida cuando se termina la lectura
            //bind() permite que this dentro de la función sea el objeto Etapa y no el FileReader
            lector.onload = function () {
                this.#xml = lector.result;
                this.procesarXML();
            }.bind(this);
            lector.readAsText(archivo);
        } else {
            this.#mostrarError("Error: el archivo " + archivo.name + " no es un archivo XML.");
        }
    }

    procesarXML() {
        try {
            this.#documento = $($.parseXML(this.#xml));
        } catch (error) {
            this.#mostrarError("Error: el archivo seleccionado no contiene un XML bien formado.");
            return;
        }

        this.actualizarTitulo();
        this.generarInformacionGeneral();
        this.generarClasificaciones();
        this.generarMultimedia();
        this.generarAltimetria();
        const cargadorKML = new CargadorKML();
        cargadorKML.leerArchivoKML();
        this.limpiarSelector();
    }

    actualizarTitulo() {
        const numero = this.#documento.find("numero").text().trim();
        const salida = this.#documento.find("lugarSalida").text().trim();
        const llegada = this.#documento.find("lugarLlegada").text().trim();
        //La fecha del XML (xs:date) tiene el formato aaaa-mm-dd: se pasa a dd/mm/aaaa
        const fecha = this.#documento.find("fecha").text().trim().split("-").reverse().join("/");

        $("main > h2").text("Etapa " + numero + ": " + salida + " a " + llegada + " (" + fecha + ")");
    }

    generarInformacionGeneral() {
        const seccion = document.createElement("section");
        $(seccion).append($("<h3></h3>").text("Datos"));

        const datos = $("<ul></ul>");
        datos.append($("<li></li>").text("Longitud: " + this.#valorConUnidad(this.#documento.find("etapa > longitud"))));
        datos.append($("<li></li>").text("Desnivel: " + this.#valorConUnidad(this.#documento.find("desnivel"))));
        datos.append($("<li></li>").text("Tiempo del ganador: " + this.#documento.find("tiempoGanador").text().trim()));
        datos.append($("<li></li>").text("Coordenadas de la salida: " + this.#coordenadas(this.#documento.find("coordenadasSalida"))));
        datos.append($("<li></li>").text("Coordenadas de la meta: " + this.#coordenadas(this.#documento.find("coordenadasLlegada"))));
        $(seccion).append(datos);

        $(seccion).append($("<h4></h4>").text("Referencias"));
        const referencias = $("<ul></ul>");
        this.#documento.find("referencia").each(function (indice, referencia) {
            const enlace = $("<a></a>")
                .attr("href", $(referencia).attr("url"))
                .attr("target", "_blank")
                .text($(referencia).text().trim());
            referencias.append($("<li></li>").append(enlace));
        });
        $(seccion).append(referencias);

        $("main > h2").after(seccion);
    }

    generarClasificaciones() {
        const seccion = $("<section></section>");
        seccion.append($("<h3></h3>").text("Clasificaciones"));

        seccion.append($("<h4></h4>").text("Clasificación de la etapa"));
        seccion.append(this.#crearClasificacion(this.#documento.find("clasificacionEtapa > corredor"), "nombreCorredor"));

        seccion.append($("<h4></h4>").text("Clasificación general"));
        seccion.append(this.#crearClasificacion(this.#documento.find("clasificacionGeneral > corredor"), "nombreCorredor"));

        seccion.append($("<h4></h4>").text("Clasificación general por equipos"));
        seccion.append(this.#crearClasificacion(this.#documento.find("clasificacionEquipos > equipo"), "nombreEquipo"));

        $("main > section").last().after(seccion);
    }

    generarMultimedia() {
        const numero = this.#documento.find("numero").text().trim();
        const salida = this.#documento.find("lugarSalida").text().trim();

        const seccion = $("<section></section>");
        seccion.append($("<h3></h3>").text("Multimedia"));

        //bind() permite que this dentro de las funciones de each sea el objeto Etapa
        this.#documento.find("foto").each(function (indice, foto) {
            const imagen = $("<img />")
                .attr("src", $(foto).text().trim())
                .attr("alt", "Fotografía " + (indice + 1) + " de la salida de la etapa " + numero + " en " + salida);
            //Las dimensiones reales solamente se conocen cuando la imagen termina de cargarse
            imagen.on("load", this.#fijarDimensiones.bind(this));
            seccion.append(imagen);
        }.bind(this));

        this.#documento.find("video").each(function (indice, video) {
            const ruta = $(video).text().trim();
            const reproductor = $("<video></video>").attr("controls", "controls").attr("preload", "metadata");
            reproductor.append($("<source />").attr("src", ruta).attr("type", this.#getTipoMIME(ruta)));
            reproductor.append($("<p></p>").text("Tu navegador no puede reproducir el vídeo " + (indice + 1) + " de la etapa."));
            seccion.append(reproductor);
        }.bind(this));

        this.#documento.find("podcast").each(function (indice, podcast) {
            const ruta = $(podcast).text().trim();
            const reproductor = $("<audio></audio>").attr("controls", "controls").attr("preload", "metadata");
            reproductor.append($("<source />").attr("src", ruta).attr("type", this.#getTipoMIME(ruta)));
            reproductor.append($("<p></p>").text("Tu navegador no puede reproducir el podcast " + (indice + 1) + " de la etapa."));
            seccion.append(reproductor);
        }.bind(this));

        $("main > section").last().after(seccion);
    }

    generarAltimetria() {
        const numero = this.#documento.find("numero").text().trim();
        const nombre = this.#documento.find("etapa > nombre").text().trim();

        const seccion = $("<section></section>");
        seccion.append($("<h3></h3>").text("Altimetría"));
        seccion.append($("<img />")
            .attr("src", "xml/altimetria.svg")
            .attr("alt", "Perfil altimétrico de la etapa " + numero + " " + nombre + ": altitud en metros frente a la distancia recorrida en kilómetros")
            .attr("width", "640")
            .attr("height", "326"));

        $("main > section").last().after(seccion);
    }

    limpiarSelector() {
        //Solo los hijos directos de <main>: el <label> y el <input> del buscador están en <search>, fuera de <main>
        $("main > label[for='archivoXML']").remove();
        $("main > input[type='file']").remove();
    }

    #valorConUnidad(elemento) {
        //Algunos valores del XML tienen espacios sobrantes ("2890 "): se eliminan con trim()
        //El atributo unidad usa "_" en lugar de espacios ("grados_decimales")
        return elemento.text().trim() + " " + elemento.attr("unidad").replace("_", " ");
    }

    #coordenadas(punto) {
        return "longitud " + this.#valorConUnidad(punto.find("longitudGeo")) +
            ", latitud " + this.#valorConUnidad(punto.find("latitudGeo")) +
            ", altitud " + this.#valorConUnidad(punto.find("altitud"));
    }

    #crearClasificacion(participantes, etiquetaNombre) {
        const lista = $("<ol></ol>");
        participantes.each(function (indice, participante) {
            let texto = $(participante).find(etiquetaNombre).text().trim();
            const diferencia = $(participante).find("diferencia");
            //El primer clasificado no tiene diferencia
            if (diferencia.length > 0) {
                texto += " (a " + diferencia.text().trim() + ")";
            }
            lista.append($("<li></li>").text(texto));
        });
        return lista;
    }

    #getTipoMIME(ruta) {
        const tipos = {
            jpeg: "image/jpeg",
            jpg: "image/jpeg",
            png: "image/png",
            mp4: "video/mp4",
            webm: "video/webm",
            mp3: "audio/mpeg",
            wav: "audio/wav",
            ogg: "audio/ogg"
        };
        return tipos[ruta.split(".").pop().toLowerCase()];
    }

    #fijarDimensiones(evento) {
        const imagen = evento.target;
        $(imagen).attr("width", imagen.naturalWidth).attr("height", imagen.naturalHeight);
    }

    #mostrarError(mensaje) {
        //Se elimina el error de un intento anterior para no acumular mensajes
        $("main > input[type='file'] + p").remove();
        $("main > input[type='file']").after($("<p></p>").text(mensaje));
    }
}

class CargadorKML {

    #ruta_kml; // Ruta del archivo KML con el recorrido de la etapa
    #xml; // Contenido (texto) del archivo KML leído con fetch()
    #puntos_kml; // Puntos del recorrido en orden, como [latitud, longitud] para Leaflet
    #salida; // Punto de salida, como [latitud, longitud]

    constructor() {
        this.#ruta_kml = "xml/etapa.kml";
        this.#puntos_kml = [];
    }

    async leerArchivoKML() {
        //En un método async, this sigue siendo el objeto CargadorKML después de cada await
        try {
            const respuesta = await fetch(this.#ruta_kml);
            if (!respuesta.ok) throw new Error("no se ha encontrado el archivo " + this.#ruta_kml);
            this.#xml = await respuesta.text();
            this.procesarArchivoKML();
            this.insertarCapaKML();
        } catch (error) {
            const mensaje = $("<p></p>").text("Error al cargar el mapa dinámico de la etapa: " + error.message);
            $("main > section").last().after(mensaje);
        }
    }

    procesarArchivoKML() {
        const kml = $($.parseXML(this.#xml));

        //bind() permite que this dentro de la función de each sea el objeto CargadorKML
        kml.find("Placemark").each(function (indice, marca) {
            const nombre = $(marca).children("name").text().trim();
            if (nombre === "Salida") {
                this.#salida = this.#convertirCoordenadas($(marca).find("Point > coordinates").text())[0];
            } else if (nombre === "Trazado aproximado de la etapa") {
                this.#puntos_kml = this.#convertirCoordenadas($(marca).find("LineString > coordinates").text());
            }
        }.bind(this));
    }

    insertarCapaKML() {
        const titulo = $("<h3></h3>").text("Mapa dinámico");
        const contenedor = document.createElement("div");
        //El <h3> y el <div> son hijos directos de <main>, debajo de la sección de Altimetría
        $("main > section").last().after(titulo, contenedor);

        const mapa = L.map(contenedor).setView(this.#salida, 12);

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors"
        }).addTo(mapa);

        L.marker(this.#salida).addTo(mapa).bindPopup("Salida: Andorra la Vella");

        const recorrido = L.polyline(this.#puntos_kml, { color: "#B20E29", weight: 5 }).addTo(mapa);
        //Ajusta el centro y el zoom para que se vea todo el recorrido (la salida queda dentro)
        mapa.fitBounds(recorrido.getBounds(), { padding: [20, 20] });
    }

    #convertirCoordenadas(texto) {
        //En KML cada punto es "longitud,latitud,altitud" y los puntos van separados por espacios
        //Leaflet necesita [latitud, longitud]
        return texto.trim().split(/\s+/).map(function (punto) {
            const valores = punto.split(",");
            return [parseFloat(valores[1]), parseFloat(valores[0])];
        });
    }
}

const etapa = new Etapa();
