export interface ModelRequest{
        model:string,
        prompt:string
}

export interface ModelResponse{
    text:string,
    inputToken:string,
    outputToken:string,

}
export interface Provider{
    name:string,
    call(request:ModelRequest): Promise<Modelresponse>
}