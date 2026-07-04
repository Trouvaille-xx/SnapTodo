export interface Action {
  readonly id: string;
  readonly label: string;
  execute(): void | Promise<void>;
}
