FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
WORKDIR /srv/wowtech
COPY *.html styles.css app.js ./
COPY robots.txt sitemap.xml site.webmanifest favicon.ico favicon.svg apple-touch-icon.png icon-192.png icon-512.png og-image.png wow-logo.webp instagram.svg ./
COPY ar/ ./ar/
COPY service-images/*-480.webp service-images/*-800.webp service-images/*-1200.webp ./service-images/
COPY client-logos/*.svg client-logos/claquet.webp client-logos/integra.png ./client-logos/
RUN nginx -t

EXPOSE 80
