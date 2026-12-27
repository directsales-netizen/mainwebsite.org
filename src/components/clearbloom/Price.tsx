export default function ClearBloomPrice({ price, sample }: { price: number; sample?: boolean }) {
  if (sample || price <= 0) {
    return <span>Price pending</span>;
  }
  return <span>{price.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</span>;
}
