// A dry cut can now be lower than the harbour. Classify by coastline.
export function offshore(x,z){
  return Math.abs(x)>832||Math.abs(z)<72||z>820||z< -1236
}
