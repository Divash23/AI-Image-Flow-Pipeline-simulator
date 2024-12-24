FROM node:20-alpine

RUN mkdir /app && mkdir /data \
    && apk add --no-cache nano docker \
    && apk add --no-cache zsh zsh-vcs coreutils shadow \
    && apk add --no-cache git \
    && apk add --no-cache procps \
    && apk add --no-cache tree \
    && apk add --no-cache py-pip python3-dev libffi-dev openssl-dev gcc libc-dev make \
    && pip install docker-compose~=1.23.0 --break-system-packages \
    && apk add --no-cache g++ linux-headers binutils-gold gnupg libstdc++ \
    && npm i -g tsc-watch

# Git configuration
RUN git config --global --add safe.directory '*'

# zsh auto complete
RUN git clone https://github.com/zsh-users/zsh-autosuggestions /root/.zsh/zsh-autosuggestions

COPY _fixtures/.zshrc /root/.zshrc

WORKDIR /app

# Set zsh as the default shell for root
RUN chsh -s /bin/zsh root

# Set the default shell to zsh
SHELL ["/bin/zsh", "-c"]

RUN usermod --shell /bin/zsh root

CMD ["/bin/zsh"]