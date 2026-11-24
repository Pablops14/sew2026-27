"use strict";

class Noticias {

    busqueda;
    url;
    apiToken;
    idioma;
    noticias;

    constructor() {
        this.busqueda = '("La Vuelta 2026" | "Vuelta a España 2026") + Jayco';
        this.url = "https://api.thenewsapi.com/v1/news/all";
        this.apiToken = "AQKRnhIs2yHMUeGcgDm2WqySHRGcEJAz0Su4Nmul";
        this.idioma = "es";
        this.noticias = [];
    }

    async buscar() {
        const url = `${this.url}?api_token=${this.apiToken}&search=${encodeURIComponent(this.busqueda)}&language=${this.idioma}`;

        try {
            const respuesta = await fetch(url);
            if (!respuesta.ok) throw new Error("No se ha podido conectar con TheNewsApi");
            const datos = await respuesta.json();
            if (datos.data.length === 0) throw new Error("No se han encontrado noticias");
            this.procesarInformacion(datos);
        } catch (error) {
            this.mostrarError("Error al obtener las noticias: " + error.message);
        }
    }

    procesarInformacion(datos) {
        //bind() permite que this dentro de la función de $.each sea el objeto Noticias
        $.each(datos.data, function (i, noticia) {
            this.noticias.push({
                titular: noticia.title,
                //Si la API no trae description se usa el snippet como entradilla
                entradilla: noticia.description || noticia.snippet,
                url: noticia.url,
                fuente: noticia.source
            });
        }.bind(this));

        this.mostrarNoticias();
    }

    crearSeccion() {
        const seccion = $("<section></section>");
        seccion.append($("<h2></h2>").text("Noticias"));
        //Se añade al final de main: el carrusel se inserta justo detrás de main > h2,
        //así que la sección de noticias queda siempre después de su article
        $("main").append(seccion);
        return seccion;
    }

    mostrarNoticias() {
        const seccion = this.crearSeccion();

        $.each(this.noticias, function (i, noticia) {
            const articulo = $("<article></article>");
            articulo.append($("<h3></h3>").text(noticia.titular));
            articulo.append($("<p></p>").text(noticia.entradilla));
            const enlace = $("<a></a>").attr("href", noticia.url).text("Leer en " + noticia.fuente);
            articulo.append($("<p></p>").append(enlace));
            seccion.append(articulo);
        });
    }

    mostrarError(mensaje) {
        const seccion = this.crearSeccion();
        seccion.append($("<p></p>").text(mensaje));
    }
}

const noticias = new Noticias();
noticias.buscar();
