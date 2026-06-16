/**
 * @CatchErrors method decorator - wraps tool execute with error handling
 */
export function CatchErrors() {
  return function (
    _target: any,
    _propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: unknown[]): Promise<string> {
      try {
        return await originalMethod.apply(this, args);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return JSON.stringify({ error: message });
      }
    };

    return descriptor;
  };
}
