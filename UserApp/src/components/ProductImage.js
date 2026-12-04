import React, { useEffect, useState } from 'react';
import { Image } from 'react-native';
import noImage from '../../assets/sem-imagem.jpg';
import Logger from '../utils/logger';
import { normalizeImageUrl } from '../utils/imageUrl';

export default function ProductImage({ uri, ...imageProps }) {
  const imageUri = normalizeImageUrl(uri);
  const [failedUri, setFailedUri] = useState('');

  useEffect(() => {
    setFailedUri('');
  }, [imageUri]);

  const remoteImageFailed = Boolean(imageUri) && failedUri === imageUri;

  return (
    <Image
      {...imageProps}
      source={imageUri && !remoteImageFailed ? { uri: imageUri } : noImage}
      onError={() => {
        if (imageUri && !remoteImageFailed) {
          Logger.warn('ProductImage', 'Falha ao carregar imagem remota do produto', {
            imageUriPresent: true,
          });
          setFailedUri(imageUri);
        }
      }}
    />
  );
}
