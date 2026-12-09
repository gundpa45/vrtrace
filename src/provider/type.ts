export interface ModelRequest{
        model:string,
        prompt:string
}

export interface ModelResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}
export interface Provider{
    name:string,
    call(request:ModelRequest): Promise<ModelResponse>
}