FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
WORKDIR /srv/wowtech
COPY index.html benefits.html clients.html 404.html styles.css app.js ./
COPY robots.txt sitemap.xml site.webmanifest favicon.ico favicon.svg apple-touch-icon.png icon-192.png icon-512.png og-image.png wow_it_tag_logo.webp instagram.svg ./
COPY ar/ ./ar/
COPY service-images/ ./service-images/
COPY client-logos/ ./client-logos/
RUN nginx -t

EXPOSE 80
