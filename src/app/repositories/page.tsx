const repositories = [
  ["tomo-compression", "Scientific algorithms, reconstruction and metrics"],
  ["phd-experiments", "Experiment scripts and cluster execution"],
  ["web-phd", "Research notebook"],
];

export default function Repositories() {
  return (
    <>
      <h1>Code</h1>
      <ul>
        {repositories.map(([name, description]) => (
          <li key={name}>
            <a href={"https://github.com/tdonnenfeld/" + name}>{name}</a>
            <p>{description}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
