// Os módulos Lethe* ligam-se por window. Aqui só se diz que existem.
interface Window {
  [modulo: `Lethe${string}`]: any;
}
